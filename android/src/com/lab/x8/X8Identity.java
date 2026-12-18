package com.lab.x8;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Locale;
import java.util.regex.Pattern;

/** Local continuity check for a known X8. Its HTTP interface is unauthenticated. */
final class X8Identity {
    private static final Pattern ADDRESS = Pattern.compile(
            "[0-9a-fA-F]{12}|[0-9a-fA-F]{2}([:-])[0-9a-fA-F]{2}(?:\\1[0-9a-fA-F]{2}){4}");
    private static final Pattern DIGEST = Pattern.compile("[0-9a-f]{64}");
    private static final String HEX = "0123456789abcdef";

    private X8Identity() {}

    static boolean valid(String value) {
        return value != null && value.length() == 64 && DIGEST.matcher(value).matches();
    }

    static String digest(Object mac) {
        if (!(mac instanceof String)) return "";
        String value = (String) mac;
        if (value.length() > 17 || !ADDRESS.matcher(value).matches()) return "";
        String canonical = value.replace(":", "").replace("-", "").toLowerCase(Locale.ROOT);
        // The I/G bit excludes multicast and broadcast. Also ignore empty
        // and redacted placeholders, while accepting locally assigned IDs.
        if ((Character.digit(canonical.charAt(1), 16) & 1) != 0
                || "000000000000".equals(canonical) || "020000000000".equals(canonical)) return "";
        try {
            byte[] bytes = MessageDigest.getInstance("SHA-256")
                    .digest(canonical.getBytes(StandardCharsets.US_ASCII));
            StringBuilder hex = new StringBuilder(64);
            for (byte b : bytes) hex.append(HEX.charAt((b & 255) >>> 4)).append(HEX.charAt(b & 15));
            return hex.toString();
        } catch (NoSuchAlgorithmException impossible) {
            throw new AssertionError(impossible);
        }
    }
}
