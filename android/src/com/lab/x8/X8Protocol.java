package com.lab.x8;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** Validate before exposing documented fields. Never forward an arbitrary object to the UI. */
final class X8Protocol {
    private static final long UINT_MAX = 4294967295L;
    private static final Pattern TYPE = Pattern.compile("[A-Za-z0-9_ -]{1,48}");
    // Only the diagnostic vocabulary may reach the system clipboard.
    private static final String ROW = "(?:skipped|(?:ok|offline|timeout|http|wrong_device|invalid_data|"
        + "invalid_host|busy|denied|too_large|unsupported|no_bridge|paused|changed|conflict) [0-9]{1,5} ms)\n";
    private static final Pattern REPORT = Pattern.compile(
        "X8 Monitor 0\\.28\\.0 \\| Read-only check\nsyncData " + ROW + "msgCount " + ROW + "syncPeq " + ROW
        + "(?:Firmware ID [0-9]{1,10}\n)?(?:Presets [0-9]{1,3} \\| Unreadable [0-9]{1,3}\n)?"
        + "Reconnects [0-9]{1,5}");

    static boolean safeReport(String text) {
        return text != null && text.length() <= 260 && REPORT.matcher(text).matches();
    }

    private static final String GOAL = "(?:bass_down|bass_up|vocal_up|vocal_down|warmth_up|"
            + "warmth_down|treble_up|treble_down|sibilance_down|punch_up)";
    private static final Pattern RECIPE = Pattern.compile("X8EQ1 (?:t5|lyd5) [123](?: " + GOAL + "){1,4}");
    private static final Pattern BATCH = Pattern.compile("Preamp:-(?:[1-9]|1[0-5])dB"
            + "(?:\nFilter (?:[1-9]|10): ON PEAK Fc [0-9]{2,5} Hz Gain -?[0-5](?:\\.[0-9])? dB Q [0-2](?:\\.[0-9]{1,2})?){10}");
    // The Studio clipboard format has a separate boundary from legacy recipes.
    // Band rows contain numeric fields only. The listener supplies one line.
    private static final Pattern STUDIO = Pattern.compile(
            "X8 EQ Studio · ChatGPT\n(?:Beyerdynamic T5 \\(3rd gen\\)|Dynaudio LYD 5) · "
            + "(?:PCM [0-9]{4,6}|REF 48000) Hz · Preamp -?[0-9]{1,2}(?:\\.[0-9])? dB\n"
            + "(?:(?:PEAK|LOW_SHELF|HIGH_SHELF) [0-9]{2,5} Hz -?[0-9]{1,2}(?:\\.[0-9])? dB Q "
            + "[0-9]{1,2}(?:\\.[0-9]{1,2})?(?: OFF)?\n){1,10}"
            + "(?:My wish|İsteğim) · [^\\p{Cc}\\u061c\\u200e\\u200f\\u2028-\\u202e\\u2066-\\u2069]{1,320}\n"
            + "(?:Consider the current draft\\. Pick 1–4 compatible goals\\. Ask first if unclear\\.\n"
            + "If MCP is connected, call x8_design_eq with device, intensity and intents only\\.|"
            + "Mevcut taslağı dikkate al\\. 1–4 uyumlu hedef seç\\. Belirsizse önce sor\\.\n"
            + "MCP bağlıysa x8_design_eq aracına yalnızca device, intensity ve intents gönder\\.)\n"
            + GOAL + "(?: " + GOAL + "){9}\n"
            + "(?:Avoid opposite goals and combining treble_up with sibilance_down\\.\n"
            + "Replace GOALS with space-separated IDs\\. Return just the one-line recipe\\.|"
            + "Zıt hedefleri veya treble_up ile sibilance_down hedeflerini birlikte seçme\\.\n"
            + "GOALS yerine hedefleri boşlukla ayırarak yaz\\. Yalnızca tek satırlık tarifi döndür\\.)\n"
            + "X8EQ1 (?:t5|lyd5) [123] GOALS");

    static boolean recipeFor(String device, String text) {
        return ("t5".equals(device) || "lyd5".equals(device)) && text != null
                && text.startsWith("X8EQ1 " + device + " ") && RECIPE.matcher(text).matches();
    }

    static boolean designText(String text) {
        if (text != null && text.startsWith("X8 EQ Studio · ChatGPT\n"))
            return text.length() <= 1600 && STUDIO.matcher(text).matches();
        return text != null && text.length() <= 1300 && (BATCH.matcher(text).matches()
                || (text.startsWith("Create a standalone listening EQ for my ")
                && text.contains("\nMy request: ")));
    }

    static final class WrongDevice extends IllegalArgumentException {
        private static final long serialVersionUID = 1L;
    }

    static String counter(String body) {
        return String.valueOf(integer(Json.parse(body), Integer.MIN_VALUE, UINT_MAX));
    }

    static String sanitize(String kind, String body) {
        return sanitize(kind, body, false);
    }

    static String sanitize(String kind, String body, boolean preflight) {
        return sanitize(kind, object(Json.parse(body)), preflight);
    }

    static String sanitize(String kind, Map<?,?> src, boolean preflight) {
        if ("sync".equals(kind)) {
            // Combined sync is private to live EQ transactions. Project the same
            // document twice without copying any unrelated device fields.
            return "{\"state\":" + sanitize("state", src, true)
                    + ",\"bank\":" + sanitize("peq", src, true) + "}";
        }
        Map<String,Object> out = new LinkedHashMap<>();
        if ("state".equals(kind) || "bluetooth".equals(kind)) {
            if (!"Luxsin-X8".equals(src.get("device"))) throw new WrongDevice();
            out.put("device", "Luxsin-X8");
            long version = integer(src.get("version"), 0, UINT_MAX);
            out.put("version", version);
            if ("bluetooth".equals(kind)) {
                if (preflight) throw new IllegalArgumentException();
                return bluetooth(src, out);
            }
            if (src.get("audioFormat") != null) out.put("audioFormat", label(src.get("audioFormat"), 128));
            number(src, out, "input", 0, 5);
            number(src, out, "output", 0, 3);
            number(src, out, "volume", 0, 200);
            // The API documents a hardware preference. Keep the raw enum for route checks.
            number(src, out, "soundStep", 0, 3);
            number(src, out, "screenLight", 0, 2);
            optionalMode(src, out, "language", 0, 2);
            optionalMode(src, out, "screenOff", 0, 4);
            optionalMode(src, out, "autoHome", 0, 3);
            optionalMode(src, out, "sleep", 0, 4);
            optionalMode(src, out, "vu", 0, 15);
            optionalMode(src, out, "vu_count", 0, 16);
            optionalMode(src, out, "vuSensor", -40, 40);
            optionalMode(src, out, "buttonShort", 0, 2);
            // Some builds supply the startup setting in lowercase. Treat
            // conflicting aliases as unknown, never as the default level.
            Object boot = src.containsKey("bootSound") ? src.get("bootSound") : src.get("bootsound");
            if (boot instanceof Long && (Long) boot >= 0 && (Long) boot <= 10
                    && (!src.containsKey("bootsound") || boot.equals(src.get("bootsound"))))
                out.put("bootSound", boot);
            optionalMode(src, out, "hdmiType", 0, 7);
            for (String key : new String[]{"xlr", "hdmimutepolar", "led_enable"})
                if (src.get(key) instanceof Long || src.get(key) instanceof Boolean)
                    number(src, out, key, 0, 1);
            for (String key : new String[]{"led_red", "led_green", "led_blue"})
                optionalMode(src, out, key, 0, 255);
            // Light modes are indices. Never guess a mapping for booleans or labels.
            if (src.get("buttonLight") instanceof Long)
                number(src, out, "buttonLight", 0, 3);
            if (src.get("knob_breathlight") instanceof Long)
                number(src, out, "knob_breathlight", 0, 1);
            // Keep the Bluetooth status code, including unknown integer values.
            // Name, title and artist never enter state or command snapshots.
            if (src.get("bt_status") instanceof Long)
                number(src, out, "bt_status", 0, UINT_MAX);
            number(src, out, "dacGain", 0, 3);
            number(src, out, "dacVolumeDirect", 0, 2);
            number(src, out, "pcm", 0, 5);
            number(src, out, "balance", -150, 150);
            number(src, out, "effect_value", 0, 15);
            number(src, out, "crossfeed_value", 0, version >= 30 ? 3 : 2);
            // Optional telemetry exposed by the stock controller. No hearing
            // profile names or measurements and no inferred defaults.
            if (version >= 30) {
                optionalMode(src, out, "crossfeed_custom_fc", 500, 1000);
                optionalMode(src, out, "crossfeed_custom_gain", 10, 150);
                optionalMode(src, out, "hearing_enable", 0, 1);
                optionalMode(src, out, "hearing_select", 0, 255);
            }
            if (version >= 31) {
                optionalMode(src, out, "hpMaxVolume", 0, 10);
                optionalMode(src, out, "hpStartupVolume", 0, 7);
            }
            number(src, out, "width_value", 0, 100);
            // The five gain fields are raw tenths of a dB.
            for (String key : new String[]{"color_bass_gain", "color_mid_gain", "color_treble_gain"})
                number(src, out, key, -100, 100);
            number(src, out, "loudness_bass_gain", 0, 100);
            number(src, out, "loudness_treble_gain", 0, 100);
            // The threshold range is documented without a unit conversion.
            number(src, out, "loudness_threshold_gain", -40, 0);
            // The reference names no scene enum. Keep a numeric ID only, never arbitrary labels.
            if (src.get("scene_value") instanceof Long)
                number(src, out, "scene_value", 0, UINT_MAX);
            for (String key : new String[]{"uac_ver", "dsp_enable", "audio_enable", "dreMode",
                    "dacImpedance", "crossfeed_enable", "effect_enable", "loudness_enable",
                    "width_enable", "color_enable", "scene_enable"}) number(src, out, key, 0, 1);
        } else if ("peq".equals(kind)) {
            if (src.containsKey("device") && !"Luxsin-X8".equals(src.get("device"))) throw new WrongDevice();
            List<Object> presets = new ArrayList<>();
            int invalid = 0;
            for (Object value : list(src.get("peq"), 512)) {
                try {
                    presets.add(preset(object(value)));
                } catch (IllegalArgumentException rejected) {
                    // Preserve array positions. Dropping one entry might mislabel the active preset.
                    Map<String,Object> unavailable = new LinkedHashMap<>();
                    unavailable.put("name", "Preset " + presets.size() + " · unreadable");
                    unavailable.put("invalid", 1L);
                    presets.add(unavailable);
                    invalid++;
                }
            }
            if (invalid > 0 && invalid == presets.size()) throw new IllegalArgumentException();
            out.put("peq", presets);
        } else throw new IllegalArgumentException();
        number(src, out, "msgCount", Integer.MIN_VALUE, UINT_MAX);
        number(src, out, "peqSelect", 0, 65535);
        number(src, out, "peqEnable", 0, 1);
        // A missing field may be supplied by the companion read. A malformed
        // field must never masquerade as a missing one to authorize a write.
        if (preflight) {
            for (String key : new String[]{"peqSelect", "peqEnable", "msgCount"})
                if (src.containsKey(key) && !out.containsKey(key)) throw new IllegalArgumentException();
            if ("state".equals(kind)) {
                for (String key : new String[]{"input", "output", "volume", "soundStep", "dacGain",
                        "dacVolumeDirect", "buttonShort", "bootSound", "vu_count"})
                    if (src.containsKey(key) && !out.containsKey(key)) throw new IllegalArgumentException();
                if (src.containsKey("bootsound") && !out.containsKey("bootSound"))
                    throw new IllegalArgumentException();
            }
        }
        String result = Json.encode(out);
        if (result.length() > 750000) throw new IllegalArgumentException();
        return result;
    }

    private static void optionalMode(Map<?,?> src, Map<String,Object> out, String key, int min, long max) {
        if (src.get(key) instanceof Long) number(src, out, key, min, max);
    }

    // A separate, on-demand view. Ignore stale text left by a disconnected
    // source, even if the firmware continues to include it in syncData.
    private static String bluetooth(Map<?,?> src, Map<String,Object> out) {
        optionalMode(src, out, "input", 0, 5);
        optionalMode(src, out, "bt_status", 0, UINT_MAX);
        optionalMode(src, out, "msgCount", Integer.MIN_VALUE, UINT_MAX);
        Object status = out.get("bt_status");
        if (Long.valueOf(4).equals(out.get("input"))
                && (Long.valueOf(1).equals(status) || Long.valueOf(2).equals(status))) {
            for (String key : new String[]{"bt_srcname", "bt_title", "bt_artist"}) {
                Object raw = src.get(key);
                if (!(raw instanceof String)) continue;
                String name = bluetoothLabel((String) raw);
                if (!name.isEmpty()) out.put(key, name);
            }
        }
        return Json.encode(out);
    }

    private static String bluetoothLabel(String text) {
        // Retain Unicode song names, with a bounded, single-line text value.
        // Disallow markup delimiters, control codes and direction overrides.
        StringBuilder label = new StringBuilder();
        for (int pos = 0, count = 0; pos < text.length() && count < 128; count++) {
            int cp = text.codePointAt(pos);
            pos += Character.charCount(cp);
            if (cp == '<' || cp == '>' || Character.isISOControl(cp)
                    || Character.getType(cp) == Character.FORMAT || cp == 0x2028 || cp == 0x2029)
                label.append(' ');
            else label.appendCodePoint(cp);
        }
        return label.toString().trim();
    }

    private static Map<String,Object> preset(Map<?,?> src) {
        Map<String,Object> out = new LinkedHashMap<>();
        out.put("name", label(src.get("name"), 192));
        for (String key : new String[]{"brand", "model", "form", "target"})
            if (src.get(key) != null) out.put(key, label(src.get(key), 192));
        if (src.get("preamp") != null) out.put("preamp", decimal(src.get("preamp")));
        number(src, out, "canDel", 0, 1);
        number(src, out, "autoPre", 0, 1);
        Object raw = src.get("filters");
        if (raw instanceof String) raw = Json.parse((String) raw);
        List<Object> filters = new ArrayList<>();
        for (Object value : list(raw, 128)) {
            Map<?,?> filter = object(value);
            Map<String,Object> normalized = new LinkedHashMap<>();
            Object type = filter.get("type");
            if (type instanceof String) {
                if (!TYPE.matcher((String)type).matches()) throw new IllegalArgumentException();
                normalized.put("type", type);
            } else normalized.put("type", integer(type, 0, 65535));
            String label = type instanceof String ? ((String) type).trim() : "";
            boolean bypass = Long.valueOf(10).equals(type) || "10".equals(label) || "BYPASS".equalsIgnoreCase(label);
            for (String key : new String[]{"fc","gain","q"}) {
                if (filter.get(key) != null) normalized.put(key, decimal(filter.get(key)));
                else if (!bypass) throw new IllegalArgumentException();
            }
            filters.add(normalized);
        }
        out.put("filters", filters);
        return out;
    }

    private static String label(Object value, int max) {
        if (!(value instanceof String) || ((String)value).length() > max) throw new IllegalArgumentException();
        return (String)value;
    }

    private static Map<?,?> object(Object value) {
        if (!(value instanceof Map)) throw new IllegalArgumentException();
        return (Map<?,?>)value;
    }

    private static List<?> list(Object value, int max) {
        if (!(value instanceof List) || ((List<?>)value).size() > max) throw new IllegalArgumentException();
        return (List<?>)value;
    }

    private static long integer(Object value, long low, long high) {
        if (!(value instanceof Long)) throw new IllegalArgumentException();
        long n = (Long)value;
        if (n < low || n > high) throw new IllegalArgumentException();
        return n;
    }

    private static double decimal(Object value) {
        if (!(value instanceof Number)) throw new IllegalArgumentException();
        double d = ((Number)value).doubleValue();
        if (!Double.isFinite(d)) throw new IllegalArgumentException();
        return d;
    }

    // Unknown optional enum values stay absent, never mapped to a plausible, incorrect label.
    private static void number(Map<?,?> src, Map<String,Object> out, String key, long min, long max) {
        Object value = src.get(key);
        if (value == null) return;
        if (value instanceof Boolean && min == 0 && max == 1) value = ((Boolean)value) ? 1L : 0L;
        if (!(value instanceof Long)) throw new IllegalArgumentException();
        long n = (Long)value;
        if (n >= min && n <= max) out.put(key, n);
    }
}
