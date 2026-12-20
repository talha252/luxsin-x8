package com.lab.x8;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Supplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** A single allowed X8 command and the complete bank expected on each side of it. */
final class PeqLive {
    private static final String[] TYPES = {"LOW_PASS", "HIGH_PASS", "BAND_PASS", "NOTCH",
            "PEAKING", "LOW_SHELF", "HIGH_SHELF", "ALL_PASS", "LPF_1ST", "HPF_1ST", "BYPASS"};
    private static final String[] METADATA = {"brand", "model", "target", "form"};
    private static final Pattern PCM = Pattern.compile("^PCM\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern DSD = Pattern.compile("\\bDSD", Pattern.CASE_INSENSITIVE);
    private static final Pattern RATE = Pattern.compile("\\b(\\d{1,6}(?:[.,]\\d+)?)\\s*(k?)hz\\b",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern FORBIDDEN = Pattern.compile(
            "[\\p{Cc}\\u061c\\u200e\\u200f\\u2028-\\u202e\\u2066-\\u2069]");

    static final class Unsupported extends IllegalArgumentException {
        private static final long serialVersionUID = 1L;
    }

    private final Snapshot before;
    private final List<Map<String,Object>> after;
    private final int selected;
    private final Map<String,Object> created;
    final boolean temporary;
    final String command;
    final int selectSlot;

    static Map<?,?> parseRequest(String request) {
        require(request != null && request.length() <= 800000);
        return object(Json.parse(request));
    }

    PeqLive(Map<?,?> intent, Supplier<String[]> archive) {
        before = new Snapshot(intent);
        after = new ArrayList<>(before.rows);
        int next = before.selected;
        Map<String,Object> current = before.rows.get(before.selected);
        Map<String,Object> body = new LinkedHashMap<>();
        Map<String,Object> addition = null;
        String op = text(intent.get("op"), 16);
        temporary = "audition".equals(op) || "restore".equals(op);
        switch (op) {
            case "audition":
            case "restore": {
                require(intent.size() == ("restore".equals(op) ? 3 : 4));
                requirePlayback(before.state, current);
                Map<String,Object> curve = "restore".equals(op) ? current : candidate(intent, false, archive);
                if (curve != current) requirePlayback(before.state, curve);
                // peqApply identifies the active slot, even when listening to B.
                Map<String,Object> apply = new LinkedHashMap<>(curve);
                apply.put("name", current.get("name"));
                apply.put("canDel", current.get("canDel"));
                body.put("peqApply", apply);
                break;
            }
            case "create":
                require(intent.size() == 4 && after.size() < 50);
                addition = candidate(intent, true, archive);
                uniqueName(addition.get("name"));
                addition.put("canDel", 1L);
                body.put("peqChange", addition);
                break;
            case "select":
                require(intent.size() == 4);
                next = index(intent.get("slot"));
                require(next != before.selected);
                break;
            case "rename": {
                require(intent.size() == 5);
                requireRevision();
                int slot = editable(intent.get("slot"));
                Map<String,Object> replacement = new LinkedHashMap<>(after.get(slot));
                String name = uniqueName(intent.get("name"));
                Map<String,Object> rename = new LinkedHashMap<>();
                rename.put("oldName", replacement.put("name", name));
                rename.put("newName", name);
                body.put("peqRename", rename);
                after.set(slot, replacement);
                break;
            }
            case "delete": {
                require(intent.size() == 4);
                int slot = editable(intent.get("slot"));
                require(slot != before.selected);
                body.put("peqRemove", Collections.singletonList(after.remove(slot).get("name")));
                next = after.indexOf(current);
                break;
            }
            case "move": {
                require(intent.size() == 5);
                requireRevision();
                int slot = editable(intent.get("slot")), to = index(intent.get("to"));
                require(slot != to);
                after.add(to, after.remove(slot));
                next = after.indexOf(current);
                List<Object> names = new ArrayList<>();
                for (Map<?,?> row : after) names.add(row.get("name"));
                body.put("peqSoft", names); // Spelling used by the stock X8 API.
                body.put("peqSelect", (long) next);
                break;
            }
            default:
                throw new IllegalArgumentException();
        }
        created = addition;
        selected = next;
        selectSlot = "select".equals(op) ? next : -1;
        command = body.isEmpty() ? null : Json.encode(body);
    }

    private int index(Object value) {
        return (int) integer(value, 0, before.rows.size() - 1);
    }

    private int editable(Object value) {
        int slot = index(value);
        require(Long.valueOf(1).equals(before.rows.get(slot).get("canDel")));
        return slot;
    }

    private void requireRevision() {
        if ((Long) before.state.get("version") < 29) throw new Unsupported();
    }

    private String uniqueName(Object value) {
        String name = name(value);
        String key = nameKey(name);
        require(name.equals(trim(name)) && !before.names.contains(key));
        return name;
    }

    // Return the validated envelope so the caller can reuse its two members.
    // The bank may contain 50 rows. Do not reparse it on the UI thread.
    Map<?,?> matching(String sync, boolean written) {
        try {
            Map<?,?> envelope = object(Json.parse(sync));
            Snapshot live = new Snapshot(envelope);
            Map<Object,Object> expected = new LinkedHashMap<>(before.state);
            Map<Object,Object> actual = new LinkedHashMap<>(live.state);
            expected.remove("bt_status");
            actual.remove("bt_status");
            if (written) {
                expected.put("msgCount", actual.get("msgCount"));
                expected.put("peqSelect", actual.get("peqSelect"));
            }
            if (!expected.equals(actual)) return null;
            if (!written) return before.rows.equals(live.rows) ? envelope : null;
            if (created == null)
                return selected == live.selected && after.equals(live.rows) ? envelope : null;

            // A save can keep the current preset or select the new one. The
            // entire prior bank must survive, in order, plus one exact addition.
            int added = live.rows.indexOf(created);
            if (added < 0 || live.rows.size() != before.rows.size() + 1) return null;
            Map<?,?> active = live.rows.get(live.selected);
            live.rows.remove(added);
            return before.rows.equals(live.rows)
                    && (active.equals(created) || active.equals(before.rows.get(before.selected))) ? envelope : null;
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static final class Snapshot {
        final Map<?,?> state;
        final List<Map<String,Object>> rows = new ArrayList<>();
        final Set<String> names = new HashSet<>();
        final int selected;

        Snapshot(Map<?,?> envelope) {
            state = object(envelope.get("state"));
            require("Luxsin-X8".equals(state.get("device")));
            integer(state.get("version"), 0, 4294967295L);
            integer(state.get("msgCount"), Integer.MIN_VALUE, 4294967295L);
            integer(state.get("input"), 0, 5);
            integer(state.get("volume"), 0, 200);
            integer(state.get("dacGain"), 0, 3);
            integer(state.get("peqEnable"), 0, 1);
            long output = integer(state.get("output"), 0, 3);
            if (state.containsKey("dacVolumeDirect")) integer(state.get("dacVolumeDirect"), 0, 2);
            require(output == 2 || (output == 0 && Long.valueOf(0).equals(state.get("dacVolumeDirect"))));

            Map<?,?> bank = object(envelope.get("bank"));
            require(bank.size() == 4);
            List<?> presets = list(bank.get("peq"), 50);
            selected = (int) integer(state.get("peqSelect"), 0, presets.size() - 1);
            for (String key : new String[]{"msgCount", "peqSelect", "peqEnable"})
                require(state.get(key).equals(bank.get(key)));
            for (Object raw : presets) {
                Map<String,Object> row = preset(object(raw));
                require(names.add(nameKey((String) row.get("name"))));
                rows.add(row);
            }
        }
    }

    private Map<String,Object> candidate(Map<?,?> intent, boolean save, Supplier<String[]> archive) {
        Map<Object,Object> raw = new LinkedHashMap<>(object(intent.get("preset")));
        if (!save && !raw.containsKey("name")) raw.put("name", before.rows.get(before.selected).get("name"));
        if (!raw.containsKey("autoPre")) raw.put("autoPre", 0L);
        if (!raw.containsKey("canDel")) raw.put("canDel", 1L);
        Map<String,Object> candidate = preset(raw);
        // Preserve any supported preset exactly, including non-peak types,
        // automatic preamp and a flat preset with an empty filter list.
        for (Map<?,?> row : before.rows) if (sameCurve(row, candidate)) return candidate;
        try {
            requireManual(candidate);
        } catch (IllegalArgumentException notManual) {
            // Only native, route-specific backups can authorize recovery of a
            // departed curve. Never trust a submitted snapshot as its own proof.
            for (String snapshot : archive.get()) {
                if (snapshot == null || snapshot.isEmpty() || snapshot.length() > 751000) continue;
                try {
                    Map<?,?> bank = object(object(Json.parse(snapshot)).get("bank"));
                    for (Object row : list(bank.get("peq"), 50))
                        if (sameCurve(preset(object(row)), candidate)) return candidate;
                } catch (IllegalArgumentException invalid) {
                    // A damaged or unsupported backup is not a source of curves.
                }
            }
            throw notManual;
        }
        return candidate;
    }

    private static boolean sameCurve(Map<?,?> row, Map<?,?> candidate) {
        return row.get("autoPre").equals(candidate.get("autoPre"))
                && row.get("preamp").equals(candidate.get("preamp"))
                && row.get("filters").equals(candidate.get("filters"));
    }

    private static void requireManual(Map<?,?> candidate) {
        // A new manual curve is a stricter subset. Reserve enough preamp
        // headroom even if every positive band overlaps at one frequency.
        require(Long.valueOf(0).equals(candidate.get("autoPre")));
        List<?> bands = (List<?>) candidate.get("filters");
        require(!bands.isEmpty());
        long tenths = scaled(candidate.get("preamp"), 10);
        for (Object band : bands) {
            Map<?,?> f = object(band);
            long type = (Long) f.get("type");
            require(type == 4 || type == 5 || type == 6);
            scaled(f.get("fc"), 1);
            long q = scaled(f.get("q"), 100);
            long gain = scaled(f.get("gain"), 10);
            if (type == 5 || type == 6) {
                require(q <= 71);
                // Q 0.71 is slightly above 1/sqrt(2). Both boosted and cut
                // shelves can overshoot, so reserve a tenth for each one.
                if (q == 71 && gain != 0) tenths++;
            }
            tenths += Math.max(0L, gain);
        }
        require(tenths <= 0);
    }

    private static void requirePlayback(Map<?,?> state, Map<?,?> curve) {
        for (String field : new String[]{"audio_enable", "dsp_enable", "peqEnable"})
            require(Long.valueOf(1).equals(state.get(field)));
        String format = text(state.get("audioFormat"), 128).trim();
        Matcher rate = RATE.matcher(format);
        require(PCM.matcher(format).find() && !DSD.matcher(format).find() && rate.find());
        double hz = Double.parseDouble(rate.group(1).replace(',', '.')) * (rate.group(2).isEmpty() ? 1 : 1000);
        require(!rate.find() && hz == Math.rint(hz) && hz >= 8000 && hz <= 192000);
        for (Object item : (List<?>) curve.get("filters")) {
            Map<?,?> f = object(item);
            if (!Long.valueOf(10).equals(f.get("type"))) require((Double) f.get("fc") < hz / 2);
        }
    }

    // Whitelist every outbound field. Normalize JSON integer/decimal spellings
    // and stock numeric/string filter IDs, without rounding audio parameters.
    private static Map<String,Object> preset(Map<?,?> raw) {
        Map<String,Object> row = new LinkedHashMap<>();
        row.put("name", name(raw.get("name")));
        row.put("autoPre", integer(raw.get("autoPre"), 0, 1));
        row.put("canDel", integer(raw.get("canDel"), 0, 1));
        row.put("preamp", decimal(raw.get("preamp"), -15, 15));
        for (String key : METADATA)
            if (raw.containsKey(key)) row.put(key, text(raw.get(key), 192));
        List<Map<String,Object>> bands = new ArrayList<>();
        for (Object item : list(raw.get("filters"), 10)) {
            Map<?,?> f = object(item);
            Map<String,Object> band = new LinkedHashMap<>();
            long type = filterType(f.get("type"));
            band.put("type", type);
            if (type != 10 || f.containsKey("fc")) band.put("fc", decimal(f.get("fc"), type == 10 ? 0 : 20, 20000));
            if (type != 10 || f.containsKey("gain")) band.put("gain", decimal(f.get("gain"), -15, 15));
            if (type != 10 || f.containsKey("q")) band.put("q", decimal(f.get("q"), type == 10 ? 0 : 0.1, 10));
            require(band.size() == f.size());
            bands.add(band);
        }
        row.put("filters", bands);
        require(raw.size() == row.size());
        return row;
    }

    private static long filterType(Object value) {
        if (value instanceof String) {
            String s = ((String) value).trim().toUpperCase(Locale.ROOT);
            if (s.matches("[0-9]|10")) return Long.parseLong(s);
            int index = Arrays.asList(TYPES).indexOf(s);
            require(index >= 0);
            return index;
        }
        return integer(value, 0, 10);
    }

    private static String name(Object value) {
        String name = text(value, 80);
        require(!FORBIDDEN.matcher(name).find() && !nameKey(name).isEmpty());
        return name;
    }

    private static String trim(String value) {
        int start = 0, end = value.length();
        while (start < end && space(value.charAt(start))) start++;
        while (end > start && space(value.charAt(end - 1))) end--;
        return value.substring(start, end);
    }

    private static boolean space(char c) {
        return c == '\ufeff' || Character.isWhitespace(c) || Character.isSpaceChar(c);
    }

    private static String nameKey(String value) {
        String normalized = Normalizer.normalize(value, Normalizer.Form.NFKC);
        return trim(normalized).toUpperCase(Locale.ROOT).toLowerCase(Locale.ROOT);
    }

    private static long scaled(Object value, int scale) {
        double n = (Double) value;
        long result = Math.round(n * scale);
        require(n == (double) result / scale);
        return result;
    }

    private static double decimal(Object value, double min, double max) {
        require(value instanceof Number);
        double number = ((Number) value).doubleValue();
        require(number >= min && number <= max);
        return number == 0 ? 0 : number;
    }

    private static long integer(Object value, long min, long max) {
        require(value instanceof Long && (Long) value >= min && (Long) value <= max);
        return (Long) value;
    }

    private static String text(Object value, int max) {
        require(value instanceof String && ((String) value).length() <= max);
        return (String) value;
    }

    private static List<?> list(Object value, int max) {
        require(value instanceof List && ((List<?>) value).size() <= max);
        return (List<?>) value;
    }

    private static Map<?,?> object(Object value) {
        require(value instanceof Map);
        return (Map<?,?>) value;
    }

    private static void require(boolean condition) {
        if (!condition) throw new IllegalArgumentException();
    }
}
