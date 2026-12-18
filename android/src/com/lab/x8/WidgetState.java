package com.lab.x8;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Immutable launcher snapshot. Only the displayed numbers, action mask and
 * digests persist. A widget intent contains a random revision, never an
 * address, a credential, a preset name or a command payload.
 */
final class WidgetState {
    static final long MAX_AGE = 31 * 60_000L;
    private static final List<String> ACTIONS = Arrays.asList("peqEnable",
            "color_enable", "loudness_enable", "width_enable", "crossfeed_enable", "effect_enable");
    private static final String[] DISPLAY = {"volume", "input", "output", "dacVolumeDirect", "dacGain",
            "dsp_enable", "audio_enable", "peqEnable", "color_enable", "loudness_enable",
            "width_enable", "crossfeed_enable", "effect_enable"};
    final String status, revision;
    final boolean tr;
    final long updatedAt;
    private final long elapsed;
    private final String binding, fingerprint;
    private final Map<?,?> display;
    private final int mask;

    private WidgetState(String status, boolean tr, String revision, long wall, long elapsed,
                        String binding, String fingerprint, Map<?,?> display, int mask) {
        this.status = status;
        this.tr = tr;
        this.revision = revision;
        this.updatedAt = wall;
        this.elapsed = elapsed;
        this.binding = binding;
        this.fingerprint = fingerprint;
        this.display = display;
        this.mask = mask;
    }

    static WidgetState empty(String status, boolean tr) {
        return new WidgetState(status, tr, UUID.randomUUID().toString(), 0, 0, "", "",
                Collections.emptyMap(), 0);
    }

    WidgetState withStatus(String next) {
        return new WidgetState(next, tr, revision, updatedAt, elapsed, binding, fingerprint, display, mask);
    }

    private static String digest(String text) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8));
            return java.util.Base64.getEncoder().encodeToString(hash);
        } catch (NoSuchAlgorithmException impossible) {
            throw new AssertionError(impossible);
        }
    }

    static WidgetState snapshot(X8Link link, String sanitized, boolean tr, long wall, long elapsed) {
        if (!link.paired()) return empty("unpaired", tr);
        if (sanitized == null || sanitized.length() > 4096) throw new IllegalArgumentException();
        String json = X8Protocol.sanitize("state", sanitized, true);
        Map<?,?> state = (Map<?,?>) Json.parse(json);
        Map<String,Object> values = new LinkedHashMap<>();
        for (String field : DISPLAY) if (state.containsKey(field)) values.put(field, state.get(field));
        int mask = 0;
        for (int i = 0; i < ACTIONS.size(); i++) {
            if (allowed(state, ACTIONS.get(i))) mask |= 1 << i;
        }
        return new WidgetState("ready", tr, UUID.randomUUID().toString(), wall, elapsed,
                digest(link.ip + "/" + link.identity), digest(json), values, mask);
    }

    int value(String key) {
        Object value = display.get(key);
        return value instanceof Long ? ((Long) value).intValue() : -1;
    }

    boolean fresh(long wall, long now) {
        // Check both clocks so restoring a process after reboot or a wall
        // clock adjustment never silently renews an old action.
        return updatedAt > 0 && elapsed >= 0 && wall >= updatedAt && now >= elapsed
                && now - elapsed < MAX_AGE && wall - updatedAt < MAX_AGE
                && Math.abs((wall - updatedAt) - (now - elapsed)) < 5000;
    }

    boolean belongsTo(X8Link link) {
        return link.paired() && binding.equals(digest(link.ip + "/" + link.identity));
    }

    boolean sameReading(WidgetState other) {
        return !binding.isEmpty() && binding.equals(other.binding) && fingerprint.equals(other.fingerprint)
                && display.equals(other.display) && mask == other.mask;
    }

    boolean can(String action) {
        int index = ACTIONS.indexOf(action);
        return index >= 0 && ("ready".equals(status) || "changed".equals(status))
                && (mask & (1 << index)) != 0;
    }

    static boolean command(String action) { return ACTIONS.contains(action); }

    private static boolean allowed(Map<?,?> a, String action) {
        boolean hp = Long.valueOf(2).equals(a.get("output"));
        if (!hp && !(Long.valueOf(0).equals(a.get("output"))
                && Long.valueOf(0).equals(a.get("dacVolumeDirect")))) return false;
        for (String key : new String[]{"input","volume","msgCount","dacGain"})
            if (!(a.get(key) instanceof Long)) return false;
        return X8Client.canQuickToggle(a, action);
    }

    String encode() {
        return Json.encode(Arrays.asList(status, revision, updatedAt, elapsed,
                binding, fingerprint, display, mask));
    }

    static WidgetState decode(String raw, boolean tr) {
        try {
            if (raw != null && raw.length() <= 1024) {
                List<?> fields = (List<?>) Json.parse(raw);
                if (fields.size() == 8 && fields.get(1) instanceof String && fields.get(4) instanceof String
                        && fields.get(5) instanceof String && fields.get(6) instanceof Map) {
                    return new WidgetState((String) fields.get(0), tr, (String) fields.get(1),
                            (Long) fields.get(2), (Long) fields.get(3), (String) fields.get(4),
                            (String) fields.get(5), (Map<?,?>) fields.get(6), ((Long) fields.get(7)).intValue());
                }
            }
        } catch (RuntimeException corrupt) { /* Require a new read. */ }
        return empty("stale", tr);
    }
}
