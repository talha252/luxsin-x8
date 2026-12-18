package com.lab.x8;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.BooleanSupplier;
import java.util.zip.GZIPInputStream;

/** One foreground job for a preselected private IPv4 address. No caller-supplied URL. */
final class X8Client {
    private static final String CUSTOM = "KLMPQRSTUVWXYZABCGHdefIJjkNOlmnopqrstuvwxyzabcghiDEF34501289+67/";
    private static final String NORMAL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    private static final String ENABLE_PEQ = "/dev/info.cgi?action=setting&peqEnable=1";
    private static final String SET_VOLUME = "/dev/info.cgi?action=setting&volume=";
    interface Connections { HttpURLConnection open(URL url) throws IOException; }
    final String host;
    private final String kind;
    private final Connections connections;
    private final AtomicBoolean attempted = new AtomicBoolean();
    private volatile boolean cancelled;
    private volatile HttpURLConnection connection;

    X8Client(String host, String kind) {
        this(host, kind, url -> (HttpURLConnection) url.openConnection(Proxy.NO_PROXY));
    }

    // Tests supply an in-memory HTTP transport for the entire job.
    X8Client(String host, String kind, Connections connections) {
        this.host = host;
        this.kind = kind;
        this.connections = connections;
    }

    static final class Result {
        final boolean ok;
        final String json;
        Result(boolean ok, String json) { this.ok = ok; this.json = json; }
        static Result failure(String code) { return new Result(false, "\"" + code + "\""); }
    }

    static boolean privateIp(String host) {
        if (host == null || host.length() < 7 || host.length() > 15) return false;
        String[] octets = host.split("\\.", -1);
        if (octets.length != 4) return false;
        int[] n = new int[4];
        for (int i = 0; i < 4; ++i) {
            String s = octets[i];
            if (s.isEmpty() || s.length() > 3 || (s.length() > 1 && s.charAt(0) == '0')) return false;
            for (int k = 0; k < s.length(); ++k) {
                int d = s.charAt(k) - '0';
                if (d < 0 || d > 9) return false;
                n[i] = n[i] * 10 + d;
            }
            if (n[i] > 255) return false;
        }
        if (n[3] == 0 || n[3] == 255) return false;
        return n[0] == 10 || (n[0] == 192 && n[1] == 168)
                || (n[0] == 172 && n[1] >= 16 && n[1] <= 31);
    }

    static String endpoint(String kind) {
        if ("counter".equals(kind)) return "/msgCount";
        if ("state".equals(kind)) return "/dev/info.cgi?action=syncData";
        if ("peq".equals(kind)) return "/dev/info.cgi?action=syncPeq";
        return null;
    }

    void cancel() { cancelled = true; }
    void disconnect() {
        HttpURLConnection c = connection;
        if (c != null) c.disconnect();
    }

    Result read() {
        return read(kind, null);
    }

    private Result read(String operation, BooleanSupplier currentSession) {
        String path = endpoint(operation);
        if (path == null) return Result.failure("unsupported");
        return request(path, operation, currentSession);
    }

    // The write path is intentionally unreachable through endpoint() and read().
    // Re-read state on both sides of the larger bank transfer. The X8 has no
    // conditional update, so the caller must also verify with a fresh readback.
    Result enablePeq(String expected, BooleanSupplier stillCurrent) {
        if (!attempted.compareAndSet(false, true)) return Result.failure("busy");
        if (!stillCurrent.getAsBoolean()) return Result.failure("paused");
        if (expected == null || expected.length() > 2048) return Result.failure("invalid_data");
        try {
            Object parsed = Json.parse(expected);
            if (!(parsed instanceof Map)) return Result.failure("invalid_data");
            Map<?,?> target = (Map<?,?>) parsed;
            if (!validTarget(target)) return Result.failure("invalid_data");
            Result first = read("state", stillCurrent);
            if (!first.ok) return first;
            Map<?,?> before = (Map<?,?>) Json.parse(first.json);
            if (!matchesOutput(before, target)) return Result.failure("changed");
            Result presets = read("peq", stillCurrent);
            if (!presets.ok) return presets;
            Map<?,?> bank = (Map<?,?>) Json.parse(presets.json);
            List<?> rows = (List<?>) bank.get("peq");
            int index = ((Long) target.get("peqSelect")).intValue();
            if (index >= rows.size()) return Result.failure("changed");
            Map<?,?> row = (Map<?,?>) rows.get(index);
            if (row.containsKey("invalid") || !target.get("name").equals(row.get("name")))
                return Result.failure("changed");
            Result last = read("state", stillCurrent);
            if (!last.ok) return last;
            Map<?,?> after = (Map<?,?>) Json.parse(last.json);
            if (!matchesOutput(after, target)) return Result.failure("changed");
            for (String key : new String[]{"peqSelect", "peqEnable", "msgCount"}) {
                Object stateValue = before.get(key);
                if (!Objects.equals(stateValue, after.get(key)) ||
                        (stateValue != null && bank.containsKey(key) && !stateValue.equals(bank.get(key))))
                    return Result.failure("changed");
            }
            // Some builds provide the selectors in only one of the two responses.
            if (!target.get("peqSelect").equals(field(after, bank, "peqSelect")))
                return Result.failure("changed");
            Object flag = field(after, bank, "peqEnable");
            if (Long.valueOf(1).equals(flag)) return new Result(true, "true");
            if (!Long.valueOf(0).equals(flag) || (target.containsKey("msgCount") &&
                    !target.get("msgCount").equals(field(after, bank, "msgCount"))))
                return Result.failure("changed");
            return request(ENABLE_PEQ, "ack", stillCurrent);
        } catch (IllegalArgumentException e) {
            return Result.failure("invalid_data");
        }
    }

    private static Object field(Map<?,?> state, Map<?,?> bank, String key) {
        return state.containsKey(key) ? state.get(key) : bank.get(key);
    }

    private static boolean matchesOutput(Map<?,?> state, Map<?,?> target) {
        return target.get("version").equals(state.get("version"))
                && target.get("output").equals(state.get("output"));
    }

    private static boolean validTarget(Map<?,?> target) {
        boolean counter = target.containsKey("msgCount");
        return target.size() == (counter ? 5 : 4)
                && within(target.get("version"), 0, 4294967295L)
                && within(target.get("output"), 0, 3)
                && within(target.get("peqSelect"), 0, 511)
                && target.get("name") instanceof String && ((String) target.get("name")).length() <= 192
                && (!counter || within(target.get("msgCount"), Integer.MIN_VALUE, 4294967295L));
    }

    private static boolean within(Object value, long min, long max) {
        return value instanceof Long && (Long) value >= min && (Long) value <= max;
    }

    // The bridge accepts an observed snapshot and a direction. Never accept a
    // destination volume, query fragment or dB value from the page.
    private static boolean validStep(Map<?,?> expected) {
        int count = 5;
        if (expected.containsKey("msgCount")) {
            if (!within(expected.get("msgCount"), Integer.MIN_VALUE, 4294967295L)) return false;
            count++;
        }
        if (expected.containsKey("soundStep")) {
            if (!within(expected.get("soundStep"), 0, 3)) return false;
            count++;
        }
        if (expected.containsKey("dacGain")) {
            if (!within(expected.get("dacGain"), 0, 3)) return false;
            count++;
        }
        if (expected.containsKey("dacVolumeDirect")) {
            if (!within(expected.get("dacVolumeDirect"), 0, 2)) return false;
            count++;
        }
        // A fixed pre-out bypasses the volume control. Do not change the
        // stored setting behind it. The flag is irrelevant for headphones.
        if (expected.containsKey("dacVolumeDirect") && !Long.valueOf(2).equals(expected.get("output"))
                && !Long.valueOf(0).equals(expected.get("dacVolumeDirect"))) return false;
        Object direction = expected.get("direction");
        return expected.size() == count && within(expected.get("version"), 0, 4294967295L)
                && within(expected.get("input"), 0, 5) && within(expected.get("output"), 0, 3)
                && within(expected.get("volume"), 0, 200)
                && (Long.valueOf(-1).equals(direction) || Long.valueOf(1).equals(direction));
    }

    private static boolean samePath(Map<?,?> state, Map<?,?> expected) {
        return matchesOutput(state, expected) && expected.get("input").equals(state.get("input"))
                && Objects.equals(expected.get("soundStep"), state.get("soundStep"))
                && Objects.equals(expected.get("dacGain"), state.get("dacGain"))
                && Objects.equals(expected.get("dacVolumeDirect"), state.get("dacVolumeDirect"));
    }

    // An absolute volume GET is the only operation provided by the X8. There
    // is no atomic compare-and-swap. Minimize the interval after syncData and
    // never replay a write, including on a timeout or malformed acknowledgement.
    Result stepVolume(String expected, BooleanSupplier stillCurrent) {
        if (!attempted.compareAndSet(false, true)) return Result.failure("busy");
        if (cancelled || !stillCurrent.getAsBoolean()) return Result.failure("paused");
        if (expected == null || expected.length() > 512) return Result.failure("invalid_data");
        try {
            Object parsed = Json.parse(expected);
            if (!(parsed instanceof Map)) return Result.failure("invalid_data");
            Map<?,?> intent = (Map<?,?>) parsed;
            if (!validStep(intent)) return Result.failure("invalid_data");
            Result initial = read("state", stillCurrent);
            if (!initial.ok) return initial;
            Map<?,?> before = (Map<?,?>) Json.parse(initial.json);
            if (!samePath(before, intent) || !intent.get("volume").equals(before.get("volume"))
                    || !Objects.equals(intent.get("msgCount"), before.get("msgCount")))
                return Result.failure("changed");
            long next = (Long) before.get("volume") + (Long) intent.get("direction");
            if (next < 0 || next > 200) return Result.failure("invalid_data");

            // A response may be lost after the X8 accepted the setting. Only a
            // matching, independently fetched state can be sent back as success.
            request(SET_VOLUME + next, "ack", stillCurrent);
            if (cancelled || Thread.currentThread().isInterrupted() || !stillCurrent.getAsBoolean())
                return Result.failure("paused");
            Result check = read("state", stillCurrent);
            if (cancelled || Thread.currentThread().isInterrupted() || !stillCurrent.getAsBoolean())
                return Result.failure("paused");
            if (!check.ok) {
                if ("\"wrong_device\"".equals(check.json)) return check;
                return Result.failure("unconfirmed");
            }
            Map<?,?> after = (Map<?,?>) Json.parse(check.json);
            if (!samePath(after, intent)) return Result.failure("changed");
            if (!Long.valueOf(next).equals(after.get("volume"))) return Result.failure("unconfirmed");
            return check;
        } catch (IllegalArgumentException e) {
            return Result.failure("invalid_data");
        }
    }

    private Result request(String path, String operation, BooleanSupplier stillCurrent) {
        if (cancelled || (stillCurrent != null && !stillCurrent.getAsBoolean())) return Result.failure("paused");
        if (!privateIp(host)) return Result.failure("invalid_host");
        try {
            URL url = new URL("http", host, 80, path);
            return receive(connections.open(url), operation, stillCurrent);
        } catch (SecurityException e) {
            return Result.failure("denied");
        } catch (IOException | RuntimeException e) {
            return Result.failure("offline");
        }
    }

    // Single-read fixture entry point.
    Result receive(HttpURLConnection c) {
        return receive(c, kind, null);
    }

    private Result receive(HttpURLConnection c, String operation, BooleanSupplier stillCurrent) {
        int cap = "counter".equals(operation) ? 256 : "peq".equals(operation) ? 2097152 :
                "ack".equals(operation) ? 4096 : 262144;
        connection = c;
        try {
            if (cancelled) return Result.failure("paused");
            c.setUseCaches(false);
            c.setInstanceFollowRedirects(false);
            c.setRequestMethod("GET");
            c.setConnectTimeout(2000);
            c.setReadTimeout(3200);
            c.setRequestProperty("Accept-Encoding", "gzip");
            c.setRequestProperty("Cache-Control", "no-store");
            c.setRequestProperty("Connection", "close");
            if (cancelled || Thread.currentThread().isInterrupted() ||
                    (stillCurrent != null && !stillCurrent.getAsBoolean()))
                return Result.failure("paused");
            if (c.getResponseCode() != HttpURLConnection.HTTP_OK) return Result.failure("http");
            if (c.getContentLengthLong() > cap) return Result.failure("too_large");
            byte[] bytes;
            try (InputStream stream = c.getInputStream()) {
                bytes = bounded(stream, cap);
            }
            if (cancelled) return Result.failure("paused");
            return new Result(true, decode(bytes, cap, operation, stillCurrent != null));
        } catch (TooLarge e) {
            return Result.failure("too_large");
        } catch (X8Protocol.WrongDevice e) {
            return Result.failure("wrong_device");
        } catch (SecurityException e) {
            return Result.failure("denied");
        } catch (SocketTimeoutException e) {
            return Result.failure("timeout");
        } catch (IllegalArgumentException e) {
            return Result.failure("invalid_data");
        } catch (IOException | RuntimeException e) {
            return Result.failure("offline");
        } finally {
            connection = null;
            c.disconnect();
        }
    }

    private static final class TooLarge extends IOException {
        private static final long serialVersionUID = 1L;
    }

    private byte[] bounded(InputStream in, int cap) throws IOException {
        byte[] buf = new byte[Math.min(8192, cap)];
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        int n;
        while ((n = in.read(buf)) != -1) {
            if (cancelled || Thread.currentThread().isInterrupted()) throw new IOException();
            if (n > cap - out.size()) throw new TooLarge();
            out.write(buf, 0, n);
        }
        return out.toByteArray();
    }

    private static String strictText(byte[] bytes) {
        try {
            return StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(bytes)).toString();
        } catch (CharacterCodingException e) { throw new IllegalArgumentException(); }
    }

    private String decode(byte[] bytes, int cap, String operation, boolean preflight) throws TooLarge {
        // Detect gzip by magic so transport-level decompression cannot produce a double decode.
        if (bytes.length >= 2 && bytes[0] == (byte)0x1f && bytes[1] == (byte)0x8b) {
            try (GZIPInputStream zip = new GZIPInputStream(new ByteArrayInputStream(bytes))) {
                bytes = bounded(zip, cap);
            } catch (TooLarge e) {
                throw e;
            } catch (IOException e) {
                throw new IllegalArgumentException();
            }
        }
        String text = strictText(bytes);
        if ("ack".equals(operation)) {
            if (!"Settings updated".equals(text.trim())) throw new IllegalArgumentException();
            return "true";
        }
        if ("counter".equals(operation)) return X8Protocol.counter(text);
        if (!text.trim().startsWith("{")) {
            StringBuilder encoded = new StringBuilder(text.length());
            for (int i = 0; i < text.length(); ++i) {
                char ch = text.charAt(i);
                if (ch == ' ' || ch == '\n' || ch == '\r' || ch == '\t') continue;
                if (ch == '=') encoded.append(ch);
                else {
                    int pos = CUSTOM.indexOf(ch);
                    if (pos < 0) throw new IllegalArgumentException();
                    encoded.append(NORMAL.charAt(pos));
                }
            }
            byte[] decoded = Base64.getDecoder().decode(encoded.toString());
            String check = Base64.getEncoder().encodeToString(decoded);
            if (!check.contentEquals(encoded) && !Base64.getEncoder().withoutPadding()
                    .encodeToString(decoded).contentEquals(encoded)) throw new IllegalArgumentException();
            text = strictText(decoded);
        }
        return X8Protocol.sanitize(operation, text, preflight);
    }
}
