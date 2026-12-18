package com.lab.x8;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.BooleanSupplier;
import java.util.function.LongSupplier;
import java.util.function.Supplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.GZIPInputStream;

/** One foreground job for a preselected private IPv4 address. No caller-supplied URL. */
final class X8Client {
    private static final String CUSTOM = "KLMPQRSTUVWXYZABCGHdefIJjkNOlmnopqrstuvwxyzabcghiDEF34501289+67/";
    private static final String NORMAL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    private static final String ENABLE_PEQ = "/dev/info.cgi?action=setting&peqEnable=1";
    private static final String SELECT_PEQ = "/dev/info.cgi?action=setting&peqSelect=";
    private static final String SYNC = "/dev/info.cgi?action=sync";
    private static final Pattern FILTER_KIND = Pattern.compile(
            "[0-9]|10|LOW_PASS|HIGH_PASS|BAND_PASS|NOTCH|PEAKING|LOW_SHELF|HIGH_SHELF|"
            + "ALL_PASS|LPF_1ST|HPF_1ST|BYPASS", Pattern.CASE_INSENSITIVE);
    private static final String SET_VOLUME = "/dev/info.cgi?action=setting&volume=";
    interface Connections { HttpURLConnection open(URL url) throws IOException; }
    final String host;
    private final String kind;
    private final Connections connections;
    private final AtomicBoolean attempted = new AtomicBoolean();
    private volatile boolean cancelled;
    private volatile HttpURLConnection connection;
    private String expectedIdentity = "";
    private volatile String verifiedIdentity = "";

    X8Client(String host, String kind) {
        this(host, kind, url -> (HttpURLConnection) url.openConnection(Proxy.NO_PROXY));
    }

    // Tests supply an in-memory HTTP transport for the entire job.
    X8Client(String host, String kind, Connections connections) {
        this.host = host;
        this.kind = kind;
        this.connections = connections;
    }

    // Configure on the native side before scheduling the job. Only an
    // explicitly empty pin allows a first connection without identity.
    X8Client pin(String digest) {
        expectedIdentity = digest;
        return this;
    }

    String identity() { return verifiedIdentity; }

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

    // Deliberately narrower than both syncData and the setting endpoint.
    // No caller-supplied parameter name is interpolated into a request.
    private enum Control {
        input(0,5), screenLight(0,2), buttonLight(0,3), knob_breathlight(0,1),
        color_enable(0,1), color_bass_gain(-100,100), color_mid_gain(-100,100),
        color_treble_gain(-100,100), loudness_enable(0,1), loudness_bass_gain(0,100),
        loudness_treble_gain(0,100), loudness_threshold_gain(-40,0),
        crossfeed_enable(0,1), crossfeed_value(0,2), width_enable(0,1), width_value(0,100);

        final int min, max;
        Control(int min, int max) { this.min = min; this.max = max; }
        boolean accepts(Object n) { return within(n, min, max); }

        boolean allowed(Map<?,?> state, Long target) {
            if (!"Luxsin-X8".equals(state.get("device")) || !within(state.get("version"), 0, 4294967295L)
                    || !within(state.get("msgCount"), Integer.MIN_VALUE, 4294967295L)
                    || !input.accepts(state.get("input")) || !within(state.get("output"), 0, 3)
                    || !within(state.get("volume"), 0, 200) || !accepts(state.get(name()))
                    || !accepts(target) || target.equals(state.get(name()))) return false;
            if (this == screenLight || this == buttonLight || this == knob_breathlight) return true;

            boolean headphones = Long.valueOf(2).equals(state.get("output"));
            if (!within(state.get("dacGain"), 0, 3)) return false;
            if (!headphones && (!Long.valueOf(0).equals(state.get("output"))
                    || !Long.valueOf(0).equals(state.get("dacVolumeDirect")))) return false;
            if (this == input) return true;
            if (!headphones && (this == crossfeed_enable || this == crossfeed_value)) return false;
            if (!Long.valueOf(1).equals(state.get("dsp_enable"))
                    || !Long.valueOf(1).equals(state.get("audio_enable"))
                    || directFormat(state.get("audioFormat"))) return false;

            // Never activate a group with an unknown stored boost or preset.
            String group = name().substring(0, name().indexOf('_') + 1);
            if (!within(state.get(group + "enable"), 0, 1)) return false;
            if (name().endsWith("_enable") && target == 1L) {
                for (Control c : values())
                    if (c.name().startsWith(group) && !c.accepts(state.get(c.name()))) return false;
            }
            return true;
        }
    }

    private static final Pattern DSD = Pattern.compile("\\bDSD", Pattern.CASE_INSENSITIVE);
    private static final Pattern RATE = Pattern.compile(
            "(\\d{2,6}(?:[.,]\\d+)?)\\s*(k?)hz", Pattern.CASE_INSENSITIVE);

    private static boolean directFormat(Object format) {
        if (!(format instanceof String)) return false;
        String s = (String) format;
        if (DSD.matcher(s).find()) return true;
        Matcher m = RATE.matcher(s);
        if (!m.find()) return false;
        double hz = Double.parseDouble(m.group(1).replace(',', '.')) * (m.group(2).isEmpty() ? 1 : 1000);
        return hz > 192000;
    }

    // Use the full sanitized snapshot, including settings in the same group.
    // Bluetooth status may change independently. After a write the counter
    // may advance or wrap, and an input change can acquire a different format.
    private static boolean controlMatches(Map<?,?> before, Map<?,?> live, Control key, Long target) {
        Map<Object,Object> expected = new LinkedHashMap<>(before);
        Map<Object,Object> actual = new LinkedHashMap<>(live);
        expected.remove("bt_status");
        actual.remove("bt_status");
        if (target != null) {
            if (!live.containsKey("msgCount")) return false;
            expected.put("msgCount", live.get("msgCount"));
            expected.put(key.name(), target);
            if (key == Control.input) {
                expected.remove("audioFormat");
                actual.remove("audioFormat");
            }
        }
        return expected.equals(actual);
    }

    Result changeControl(String expected, BooleanSupplier stillCurrent) {
        if (!attempted.compareAndSet(false, true)) return Result.failure("busy");
        if (cancelled || !stillCurrent.getAsBoolean()) return Result.failure("paused");
        if (expected == null || expected.length() > 4096) return Result.failure("invalid_data");
        try {
            Object parsed = Json.parse(expected);
            if (!(parsed instanceof Map)) return Result.failure("invalid_data");
            Map<?,?> intent = (Map<?,?>) parsed;
            if (intent.size() != 3 || !(intent.get("key") instanceof String)
                    || !(intent.get("value") instanceof Long) || !(intent.get("before") instanceof Map))
                return Result.failure("invalid_data");
            Control key = Control.valueOf((String) intent.get("key"));
            Long value = (Long) intent.get("value");
            Map<?,?> before = (Map<?,?>) intent.get("before");
            if (!key.allowed(before, value)) return Result.failure("invalid_data");
            Result first = read("state", stillCurrent);
            if (!first.ok) return first;
            if (!controlMatches(before, (Map<?,?>) Json.parse(first.json), key, null))
                return Result.failure("changed");

            // Exactly one attempt. A reply can be lost even after acceptance.
            // Only matching independent readback can establish success.
            request("/dev/info.cgi?action=setting&" + key.name() + "=" + value, "ack", stillCurrent);
            if (cancelled || Thread.currentThread().isInterrupted() || !stillCurrent.getAsBoolean())
                return Result.failure("paused");
            Result check = read("state", stillCurrent);
            if (cancelled || Thread.currentThread().isInterrupted() || !stillCurrent.getAsBoolean())
                return Result.failure("paused");
            if (!check.ok && "\"wrong_device\"".equals(check.json)) return check;
            if (!check.ok || !controlMatches(before, (Map<?,?>) Json.parse(check.json), key, value))
                return Result.failure("unconfirmed");
            return check;
        } catch (IllegalArgumentException e) {
            return Result.failure("invalid_data");
        }
    }

    // Only the slot number reaches the wire. Bind both ends of the switch to
    // the user's snapshot, including Undo. An unchanged name, index or counter
    // alone cannot establish that the selected filters are still the same.
    Result selectPeq(String expected, BooleanSupplier stillCurrent) {
        if (!attempted.compareAndSet(false, true)) return Result.failure("busy");
        if (cancelled || !stillCurrent.getAsBoolean()) return Result.failure("paused");
        if (expected == null || expected.length() > 65536) return Result.failure("invalid_data");
        try {
            Object parsed = Json.parse(expected);
            if (!(parsed instanceof Map)) return Result.failure("invalid_data");
            Map<?,?> intent = (Map<?,?>) parsed;
            if (!validSelection(intent)) return Result.failure("invalid_data");
            Result first = read("state", stillCurrent);
            if (!first.ok) return first;
            if (!selectionState((Map<?,?>) Json.parse(first.json), intent)) return Result.failure("changed");
            Result presets = read("peq", stillCurrent);
            if (!presets.ok) return presets;
            Map<?,?> bank = (Map<?,?>) Json.parse(presets.json);
            List<?> rows = (List<?>) bank.get("peq");
            int prior = ((Long) intent.get("peqSelect")).intValue();
            int slot = ((Long) intent.get("slot")).intValue();
            if (!selectorsMatch(bank, intent) || prior >= rows.size() || slot >= rows.size()
                    || !samePreset((Map<?,?>) rows.get(prior), (Map<?,?>) intent.get("prior"))
                    || !samePreset((Map<?,?>) rows.get(slot), (Map<?,?>) intent.get("preset")))
                return Result.failure("changed");
            Result last = read("state", stillCurrent);
            if (!last.ok) return last;
            if (!selectionState((Map<?,?>) Json.parse(last.json), intent)) return Result.failure("changed");
            // Acknowledgment only. The dashboard must read both state and bank
            // again before it can claim success or offer Undo.
            return request(SELECT_PEQ + slot, "ack", stillCurrent);
        } catch (IllegalArgumentException e) {
            return Result.failure("invalid_data");
        }
    }

    private static boolean validSelection(Map<?,?> a) {
        int count = 10;
        if (a.containsKey("dacGain")) {
            if (!within(a.get("dacGain"), 0, 3)) return false;
            count++;
        }
        if (a.containsKey("dacVolumeDirect")) {
            if (!within(a.get("dacVolumeDirect"), 0, 2)) return false;
            if (Long.valueOf(0).equals(a.get("output")) && !Long.valueOf(0).equals(a.get("dacVolumeDirect")))
                return false;
            count++;
        }
        return a.size() == count && within(a.get("version"), 0, 4294967295L)
                && within(a.get("input"), 0, 5)
                && (Long.valueOf(0).equals(a.get("output")) || Long.valueOf(2).equals(a.get("output")))
                && within(a.get("volume"), 0, 200)
                && within(a.get("msgCount"), Integer.MIN_VALUE, 4294967295L)
                && within(a.get("peqEnable"), 0, 1) && within(a.get("peqSelect"), 0, 511)
                && within(a.get("slot"), 0, 511) && !a.get("slot").equals(a.get("peqSelect"))
                && validPreset(a.get("prior")) && validPreset(a.get("preset"));
    }

    private static boolean selectorsMatch(Map<?,?> live, Map<?,?> a) {
        return a.get("msgCount").equals(live.get("msgCount"))
                && a.get("peqSelect").equals(live.get("peqSelect"))
                && a.get("peqEnable").equals(live.get("peqEnable"));
    }

    private static boolean selectionState(Map<?,?> live, Map<?,?> a) {
        return matchesOutput(live, a) && selectorsMatch(live, a)
                && a.get("input").equals(live.get("input")) && a.get("volume").equals(live.get("volume"))
                && Objects.equals(a.get("dacGain"), live.get("dacGain"))
                && Objects.equals(a.get("dacVolumeDirect"), live.get("dacVolumeDirect"));
    }

    static boolean validPreset(Object raw) {
        if (!(raw instanceof Map)) return false;
        Map<?,?> p = (Map<?,?>) raw;
        if (p.size() != 4 || !(p.get("name") instanceof String) || ((String) p.get("name")).length() > 192
                || !within(p.get("autoPre"), 0, 1) || !(p.get("preamp") instanceof Number)
                || Math.abs(((Number) p.get("preamp")).doubleValue()) > 120
                || !(p.get("filters") instanceof List)) return false;
        List<?> filters = (List<?>) p.get("filters");
        if (filters.size() > 128) return false;
        for (Object item : filters) {
            if (!(item instanceof Map)) return false;
            Map<?,?> f = (Map<?,?>) item;
            Object type = f.get("type");
            String label = type instanceof String ? ((String) type).trim() : "";
            if (!within(type, 0, 10) && !FILTER_KIND.matcher(label).matches()) return false;
            boolean bypass = Long.valueOf(10).equals(type) || "BYPASS".equalsIgnoreCase(label) || "10".equals(label);
            int fields = 1;
            for (String key : new String[]{"fc","gain","q"}) {
                if (bypass && !f.containsKey(key)) continue;
                if (!(f.get(key) instanceof Number)) return false;
                double n = ((Number) f.get(key)).doubleValue();
                if (!bypass && ("gain".equals(key) ? Math.abs(n) > 120 : n <= 0)) return false;
                fields++;
            }
            if (f.size() != fields) return false;
        }
        return true;
    }

    // Sanitized filter numbers are doubles. JS serializes integral values as
    // integers. Compare their values exactly without rounding or an epsilon.
    private static boolean sameNumber(Object a, Object b) {
        return a instanceof Number && b instanceof Number
                && ((Number) a).doubleValue() == ((Number) b).doubleValue();
    }

    private static boolean samePreset(Map<?,?> live, Map<?,?> wanted) {
        if (live.containsKey("invalid") || !wanted.get("name").equals(live.get("name"))
                || !wanted.get("autoPre").equals(live.get("autoPre"))
                || !sameNumber(wanted.get("preamp"), live.get("preamp"))) return false;
        List<?> actual = (List<?>) live.get("filters"), expected = (List<?>) wanted.get("filters");
        if (actual.size() != expected.size()) return false;
        for (int i = 0; i < expected.size(); ++i) {
            Map<?,?> a = (Map<?,?>) actual.get(i), b = (Map<?,?>) expected.get(i);
            if (!a.keySet().equals(b.keySet()) || !a.get("type").equals(b.get("type"))) return false;
            for (Object key : b.keySet())
                if (!"type".equals(key) && !sameNumber(a.get(key), b.get(key))) return false;
        }
        return true;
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

    // Only the dashboard supplies a monotonic clock. Durations are available
    // after readback succeeds and never form part of the X8 status payload.
    static final class StepTimes {
        final long preflightNs, writeNs, confirmNs;
        StepTimes(long preflightNs, long writeNs, long confirmNs) {
            this.preflightNs = preflightNs;
            this.writeNs = writeNs;
            this.confirmNs = confirmNs;
        }
    }
    private StepTimes stepTimes;
    StepTimes stepTimes() { return stepTimes; }

    Result stepVolume(String expected, BooleanSupplier stillCurrent) {
        return stepVolume(expected, stillCurrent, null);
    }

    // An absolute volume GET is the only operation provided by the X8. There
    // is no atomic compare-and-swap. Minimize the interval after syncData and
    // never replay a write, including on a timeout or malformed acknowledgement.
    Result stepVolume(String expected, BooleanSupplier stillCurrent, LongSupplier clock) {
        if (!attempted.compareAndSet(false, true)) return Result.failure("busy");
        if (cancelled || !stillCurrent.getAsBoolean()) return Result.failure("paused");
        if (expected == null || expected.length() > 512) return Result.failure("invalid_data");
        try {
            Object parsed = Json.parse(expected);
            if (!(parsed instanceof Map)) return Result.failure("invalid_data");
            Map<?,?> intent = (Map<?,?>) parsed;
            if (!validStep(intent)) return Result.failure("invalid_data");
            long start = clock == null ? 0 : clock.getAsLong();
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
            long writing = clock == null ? 0 : clock.getAsLong();
            request(SET_VOLUME + next, "ack", stillCurrent);
            if (cancelled || Thread.currentThread().isInterrupted() || !stillCurrent.getAsBoolean())
                return Result.failure("paused");
            long confirming = clock == null ? 0 : clock.getAsLong();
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
            if (clock != null) stepTimes = new StepTimes(writing - start, confirming - writing,
                    clock.getAsLong() - confirming);
            return check;
        } catch (IllegalArgumentException e) {
            return Result.failure("invalid_data");
        }
    }

    // No raw method, URL or command is exposed to the WebView. Sync reads status
    // and the complete bank together, including the X8's shared message counter.
    Result liveEq(String expected, BooleanSupplier stillCurrent) {
        return liveEq(expected, stillCurrent, () -> true);
    }

    Result liveEq(String expected, BooleanSupplier stillCurrent, BooleanSupplier beforeWrite) {
        return liveEq(expected, stillCurrent, beforeWrite, () -> new String[0]);
    }

    Result liveEq(String expected, BooleanSupplier stillCurrent, BooleanSupplier beforeWrite,
                  Supplier<String[]> archive) {
        if (!attempted.compareAndSet(false, true)) return Result.failure("busy");
        if (paused(stillCurrent)) return Result.failure("paused");
        if (expected == null || expected.length() > 800000) return Result.failure("invalid_data");
        PeqLive plan;
        try {
            plan = new PeqLive(expected, archive);
        } catch (PeqLive.Unsupported e) {
            return Result.failure("unsupported");
        } catch (IllegalArgumentException e) {
            return Result.failure("invalid_data");
        }
        Result first = request(SYNC, "sync", stillCurrent);
        if (paused(stillCurrent)) return Result.failure("paused");
        if (!first.ok) return first;
        if (!plan.matches(first.json, false)) return Result.failure("changed");
        if (paused(stillCurrent)) return Result.failure("paused");
        if (!beforeWrite.getAsBoolean()) return Result.failure("backup");
        if (paused(stillCurrent)) return Result.failure("paused");

        // Never replay a command, even after an ambiguous response. For an
        // audition there is no independent proof of the transient DSP curve.
        Result ack = plan.selectSlot >= 0
                ? request(SELECT_PEQ + plan.selectSlot, "ack", stillCurrent)
                : request("/dev/info.cgi", "peqAck", stillCurrent, peqForm(plan.command));
        if (paused(stillCurrent) || "\"paused\"".equals(ack.json)) return Result.failure("paused");
        Result after = request(SYNC, "sync", stillCurrent);
        if (paused(stillCurrent)) return Result.failure("paused");
        if (!after.ok && "\"wrong_device\"".equals(after.json)) return after;
        if (!after.ok || (plan.temporary && !ack.ok) || !plan.matches(after.json, true))
            return Result.failure("unconfirmed");
        return after;
    }

    private static byte[] peqForm(String command) {
        String encoded = Base64.getEncoder().encodeToString(command.getBytes(StandardCharsets.UTF_8));
        StringBuilder custom = new StringBuilder(encoded.length());
        for (int i = 0; i < encoded.length(); ++i) {
            char ch = encoded.charAt(i);
            custom.append(ch == '=' ? ch : CUSTOM.charAt(NORMAL.indexOf(ch)));
        }
        try {
            return ("json=" + URLEncoder.encode(custom.toString(), "UTF-8")).getBytes(StandardCharsets.US_ASCII);
        } catch (java.io.UnsupportedEncodingException impossible) {
            throw new AssertionError(impossible);
        }
    }

    private boolean paused(BooleanSupplier stillCurrent) {
        return cancelled || Thread.currentThread().isInterrupted()
                || (stillCurrent != null && !stillCurrent.getAsBoolean());
    }

    private Result request(String path, String operation, BooleanSupplier stillCurrent) {
        return request(path, operation, stillCurrent, null);
    }

    private Result request(String path, String operation, BooleanSupplier stillCurrent, byte[] form) {
        verifiedIdentity = "";
        if (paused(stillCurrent)) return Result.failure("paused");
        if (!privateIp(host)) return Result.failure("invalid_host");
        try {
            URL url = new URL("http", host, 80, path);
            return receive(connections.open(url), operation, stillCurrent, form);
        } catch (SecurityException e) {
            return Result.failure("denied");
        } catch (IOException | RuntimeException e) {
            return Result.failure("offline");
        }
    }

    // Single-read fixture entry point.
    Result receive(HttpURLConnection c) {
        verifiedIdentity = "";
        return receive(c, kind, null, null);
    }

    private Result receive(HttpURLConnection c, String operation, BooleanSupplier stillCurrent, byte[] form) {
        int cap = "counter".equals(operation) ? 256 :
                ("peq".equals(operation) || "sync".equals(operation)) ? 2097152 :
                ("ack".equals(operation) || "peqAck".equals(operation)) ? 4096 : 262144;
        connection = c;
        try {
            if (cancelled) return Result.failure("paused");
            c.setUseCaches(false);
            c.setInstanceFollowRedirects(false);
            c.setRequestMethod(form == null ? "GET" : "POST");
            if (form != null) {
                // Fixed length prevents buffering/replaying the request on a redirect.
                c.setDoOutput(true);
                c.setFixedLengthStreamingMode(form.length);
                c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8");
            }
            c.setConnectTimeout(2000);
            c.setReadTimeout(3200);
            c.setRequestProperty("Accept-Encoding", "gzip");
            c.setRequestProperty("Cache-Control", "no-store");
            c.setRequestProperty("Connection", "close");
            if (paused(stillCurrent)) return Result.failure("paused");
            if (form != null) {
                try (OutputStream out = c.getOutputStream()) {
                    if (paused(stillCurrent)) return Result.failure("paused");
                    out.write(form);
                }
            }
            if (c.getResponseCode() != HttpURLConnection.HTTP_OK) return Result.failure("http");
            if (c.getContentLengthLong() > cap) return Result.failure("too_large");
            byte[] bytes;
            try (InputStream stream = c.getInputStream()) {
                bytes = bounded(stream, cap);
            }
            if (cancelled) return Result.failure("paused");
            // The stock PEQ POST contract provides HTTP status only.
            return new Result(true, form != null ? "true" : decode(bytes, cap, operation, stillCurrent != null));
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
        Object parsed = Json.parse(text);
        if (!(parsed instanceof Map)) throw new IllegalArgumentException();
        Map<?,?> raw = (Map<?,?>) parsed;
        String safe = X8Protocol.sanitize(operation, raw, preflight);
        if ("state".equals(operation) || "sync".equals(operation)) {
            // Bind each preflight and readback to the device that was paired,
            // even if DHCP later gives its address to another Luxsin X8.
            String id = X8Identity.digest(raw.get("mac"));
            if (!"".equals(expectedIdentity) && !id.equals(expectedIdentity))
                throw new X8Protocol.WrongDevice();
            verifiedIdentity = id;
        }
        return safe;
    }
}
