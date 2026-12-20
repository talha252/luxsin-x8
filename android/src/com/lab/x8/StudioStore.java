package com.lab.x8;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/** Allowlist the small set of Studio preferences exposed to the local editor. */
final class StudioStore {
    private StudioStore() {}

    static boolean fits(String json) {
        return json != null && json.length() <= 102400;
    }

    static String key(String name, X8Link link) {
        if ("blind-t5".equals(name) || "blind-lyd5".equals(name)) return name;
        if (name == null || name.length() > 32768) return null;
        int slash = name.indexOf('/');
        if (slash < 0 || slash == name.length() - 1) return null;
        String route = name.substring(0, slash);
        boolean demo = route.matches("history-demo-[0-3]");
        if (!demo && (!route.matches("history-[0-3]") || !link.verified)) return null;

        // The bridge never reveals an identity or an address. A paired unit can
        // change address without losing its drafts. Demo has a dedicated scope.
        String unit = demo ? "demo" : link.paired() ? link.identity : link.ip;
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(
                    (unit + "/" + name).getBytes(StandardCharsets.UTF_8));
            StringBuilder key = new StringBuilder(route).append('.');
            for (byte b : hash) {
                key.append(Character.forDigit((b >>> 4) & 15, 16));
                key.append(Character.forDigit(b & 15, 16));
            }
            return key.toString();
        } catch (NoSuchAlgorithmException impossible) {
            throw new AssertionError(impossible);
        }
    }
}
