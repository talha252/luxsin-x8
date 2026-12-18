package com.lab.x8;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.BooleanSupplier;
import java.util.function.IntPredicate;
import java.util.function.LongSupplier;

/** One launcher event. A read or a stale tap can never become a deferred write. */
final class WidgetCommand {
    private final X8Link link;
    private final X8Client.Connections network;
    private final BooleanSupplier current;
    private final IntPredicate preview;
    private final LongSupplier wall, elapsed;
    private final AtomicBoolean started = new AtomicBoolean();
    private volatile X8Client active;
    private volatile boolean cancelled;
    private int output = -1;

    WidgetCommand(X8Link link, X8Client.Connections network, BooleanSupplier current,
                  IntPredicate preview, LongSupplier wall, LongSupplier elapsed) {
        this.link = link;
        this.network = network;
        this.current = current;
        this.preview = preview;
        this.wall = wall;
        this.elapsed = elapsed;
    }

    void cancel() {
        cancelled = true;
        X8Client client = active;
        if (client != null) client.cancel();
    }

    void disconnect() {
        X8Client client = active;
        if (client != null) client.disconnect();
    }

    private boolean permitted() {
        return !cancelled && current.getAsBoolean() && (output < 0 || !preview.test(output));
    }

    private X8Client client(String kind) {
        X8Client job = new X8Client(link.ip, kind, network).pin(link.identity);
        active = job;
        if (!permitted()) job.cancel();
        return job;
    }

    private WidgetState reading(String json, boolean tr) {
        return WidgetState.snapshot(link, json, tr, wall.getAsLong(), elapsed.getAsLong());
    }

    WidgetState run(WidgetState shown, String action) {
        if (!started.compareAndSet(false, true) || !permitted()) return WidgetState.empty("stale", shown.tr);
        if (!"refresh".equals(action) && !WidgetState.command(action)) return shown.withStatus("stale");
        if (!link.paired()) return WidgetState.empty("unpaired", shown.tr);
        X8Client.Result read = client("state").read();
        if (!read.ok || !permitted()) return WidgetState.empty("offline", shown.tr);
        WidgetState live = reading(read.json, shown.tr);
        output = live.value("output");
        if (output >= 0 && preview.test(output)) return live.withStatus("preview");
        if ("refresh".equals(action)) return live;
        // Only the exact rendered snapshot can authorize this tap. Compare
        // every sanitized field, even if firmware happened to reuse a counter.
        if (!shown.can(action) || !live.can(action) || !shown.fresh(live.updatedAt, elapsed.getAsLong())
                || !shown.sameReading(live) || !permitted()) return live.withStatus("changed");

        Map<?,?> state = (Map<?,?>) Json.parse(read.json);
        X8Client.Result result;
        if ("peqEnable".equals(action) && live.value(action) == 0) {
            result = enable(state);
        } else {
            Map<String,Object> toggle = new LinkedHashMap<>();
            toggle.put("key", action);
            toggle.put("value", 1 - live.value(action));
            toggle.put("before", state);
            result = client("state").changeControl(Json.encode(toggle), this::permitted);
        }
        if (!result.ok || !permitted()) return WidgetState.empty("unconfirmed", shown.tr);
        return reading(result.json, shown.tr);
    }

    private static boolean agrees(Map<?,?> state, Map<?,?> bank) {
        for (String key : new String[]{"msgCount", "peqEnable", "peqSelect"})
            if (bank.containsKey(key) && !bank.get(key).equals(state.get(key))) return false;
        return true;
    }

    // Enable goes through the dedicated preset check, not the scalar control
    // endpoint. Prove both the selection and bank still match after the ack.
    private X8Client.Result enable(Map<?,?> state) {
        X8Client.Result failure = X8Client.Result.failure("unconfirmed");
        X8Client.Result read = client("peq").read();
        if (!read.ok || !permitted()) return failure;
        Map<?,?> bank = (Map<?,?>) Json.parse(read.json);
        List<?> presets = (List<?>) bank.get("peq");
        int slot = ((Long) state.get("peqSelect")).intValue();
        if (!agrees(state, bank) || slot >= presets.size()) return failure;
        Map<?,?> preset = (Map<?,?>) presets.get(slot);
        if (preset.containsKey("invalid") || !(preset.get("name") instanceof String)) return failure;
        Map<String,Object> target = new LinkedHashMap<>();
        for (String k : new String[]{"version", "msgCount", "output", "peqSelect"})
            target.put(k, state.get(k));
        target.put("name", preset.get("name"));
        X8Client.Result ack = client("state").enablePeq(Json.encode(target), this::permitted);
        if (!ack.ok || !permitted()) return failure;
        X8Client.Result confirmed = client("state").read();
        if (!confirmed.ok || !permitted()) return failure;
        Map<?,?> after = (Map<?,?>) Json.parse(confirmed.json);
        Map<Object,Object> expected = new LinkedHashMap<>(state);
        expected.put("msgCount", after.get("msgCount"));
        expected.put("peqEnable", 1L);
        if (!expected.equals(after)) return failure;
        X8Client.Result checked = client("peq").read();
        if (!checked.ok || !permitted()) return failure;
        Map<?,?> afterBank = (Map<?,?>) Json.parse(checked.json);
        if (!agrees(after, afterBank) || !presets.equals(afterBank.get("peq"))) return failure;
        return confirmed;
    }
}
