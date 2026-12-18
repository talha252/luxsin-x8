package com.lab.x8;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

/** One in-memory permission to show a single, route-bound controller.
 * All timestamps use elapsedRealtime, including sleep. No host in the Intent. */
final class LockDialSession {
    private static final long LENGTH = 30 * 60_000L;
    private static volatile LockDialSession selected;
    final String host;
    final String ticket = UUID.randomUUID().toString();
    final long started;
    private final Map<String,Object> route;
    private volatile boolean claimed;
    private int lastStep;
    final Observation live = new Observation();

    private LockDialSession(String host, Map<String,Object> route, long now) {
        this.host = host;
        this.route = route;
        this.started = now;
    }

    // Only the positive button in the unlocked native dialog can issue a grant.
    static LockDialSession offer(String host, Observation source, String expected, long now) {
        if (!source.forHost(host, now) || !source.matches(expected, now)) return null;
        return selected = new LockDialSession(host, source.values, now);
    }

    // Called on the main thread. A restored Intent, even in this process, is insufficient.
    static LockDialSession claim(String ticket, long now) {
        LockDialSession s = selected;
        if (s == null || s.claimed || !s.ticket.equals(ticket)
                || now < s.started || now - s.started >= 10_000L) return null;
        s.claimed = true;
        return s;
    }

    static void revoke() { selected = null; }
    void end() { if (selected == this) revoke(); }
    void expireInvitation() { if (!claimed) end(); }

    int seconds(long now) {
        long left = LENGTH - (now - started);
        if (!claimed || selected != this || now < started || left <= 0) return 0;
        return (int)((left + 999) / 1000);
    }

    static boolean readable(String kind) {
        return "state".equals(kind) || "counter".equals(kind);
    }

    // Stale state is never used to authorize a step, including after returning from sleep.
    // Bind the route for the whole session. A new output requires a fresh user choice.
    String state(String json, long now) {
        if (seconds(now) == 0 || !live.update(host, json, now)) return null;
        for (String key : new String[]{"version","input","output","soundStep","dacGain","dacVolumeDirect"}) {
            if (!Objects.equals(route.get(key), live.values.get(key))) {
                live.clear();
                end();
                return null;
            }
        }
        Map<String,Object> result = new LinkedHashMap<>(live.values);
        result.put("device", "Luxsin-X8");
        return Json.encode(result);
    }

    boolean acceptStep(int id, String expected, long now) {
        if (id <= lastStep || seconds(now) == 0 || !live.fresh(now)
                || expected == null || expected.length() > 512) return false;
        try {
            Object parsed = Json.parse(expected);
            if (!(parsed instanceof Map)) return false;
            Map<?,?> target = (Map<?,?>)parsed;
            Object direction = target.remove("direction");
            if (!live.values.equals(target) ||
                    !(Long.valueOf(1).equals(direction) || Long.valueOf(-1).equals(direction))) return false;
            long next = (Long)target.get("volume") + (Long)direction;
            if (next < 0 || next > 200) return false;
            lastStep = id;
            live.clear(); // The next step needs a verified reply or a fresh read.
            return true;
        } catch (IllegalArgumentException invalid) { return false; }
    }

    /** Native observations only. The JS request must exactly match this snapshot. */
    static final class Observation {
        private Map<String,Object> values;
        private String address, lastCounter;
        private long seen, checked;

        void clear() { values = null; address = null; }

        boolean update(String host, String json, long now) {
            clear();
            if (!X8Client.privateIp(host) || json == null) return false;
            try {
                Map<?,?> src = (Map<?,?>)Json.parse(X8Protocol.sanitize("state", json, true));
                Map<String,Object> result = new LinkedHashMap<>();
                for (String key : new String[]{"version","input","output","volume",
                        "msgCount","soundStep","dacGain","dacVolumeDirect"}) {
                    if (src.containsKey(key)) result.put(key, src.get(key));
                }
                if (!result.containsKey("input") || !result.containsKey("output")
                        || !result.containsKey("volume")) return false;
                values = result;
                address = host;
                lastCounter = result.containsKey("msgCount") ? String.valueOf(result.get("msgCount")) : null;
                seen = checked = now;
                return true;
            } catch (IllegalArgumentException invalid) { return false; }
        }

        void counter(String value, long now) {
            if (values == null) return;
            if (value == null || (lastCounter != null && !lastCounter.equals(value))) clear();
            else {
                lastCounter = value;
                checked = now;
            }
        }

        private boolean fresh(long now) {
            return values != null && now >= checked && now - checked < 4500
                    && now >= seen && now - seen < 30_000;
        }

        boolean forHost(String host, long now) {
            return fresh(now) && address.equals(host);
        }

        boolean canOpenEditor(String host, int output, long now) {
            return (output == 0 || output == 2) && forHost(host, now)
                    && Long.valueOf(output).equals(values.get("output"));
        }

        boolean matches(String expected, long now) {
            if (!fresh(now) || expected == null || expected.length() > 512) return false;
            try { return values.equals(Json.parse(expected)); }
            catch (IllegalArgumentException invalid) { return false; }
        }
    }
}
