package com.lab.x8;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Run the real widget transactions against a paired, in-memory X8. */
public final class WidgetCommandTest {
    private static final String HOST = "192.168.1.80";
    private static final String MAC = "02:00:00:00:00:19";
    private static final X8Link LINK = new X8Link(HOST, X8Identity.digest(MAC), true, false);
    private static final String[] EFFECTS = {"peqEnable", "color_enable", "loudness_enable",
            "width_enable", "crossfeed_enable", "effect_enable"};
    private static int assertions;

    private static void check(boolean condition) {
        if (!condition) throw new AssertionError("Widget check " + (assertions + 1));
        assertions++;
    }

    private static final class Device implements X8Client.Connections {
        final Map<String,Object> data = new LinkedHashMap<>();
        long wall = 5_000_000, elapsed = 5_000;
        int requests, writes, bankReads, maxReads = 50;
        boolean mismatch, silent, preview, locked;
        String path, preset = "Personal";
        final WidgetCommand engine = new WidgetCommand(LINK, this, () -> !locked && requests < maxReads,
                output -> preview && output == 2, () -> wall, () -> elapsed);

        Device() {
            data.put("mac", MAC);
            data.put("device", "Luxsin-X8");
            data.put("version", 31L);
            data.put("volume", 80L);
            data.put("audioFormat", "PCM 48 kHz");
            data.put("msgCount", 18L);
            data.put("input", 1L);
            data.put("output", 2L);
            data.put("audio_enable", 1L);
            data.put("dsp_enable", 1L);
            for (String k : EFFECTS) data.put(k, 0L);
            for (String k : new String[]{"dacVolumeDirect","dacGain","soundStep","peqSelect",
                    "color_bass_gain","color_mid_gain","color_treble_gain","loudness_threshold_gain",
                    "loudness_bass_gain","loudness_treble_gain","crossfeed_value","effect_value",
                    "width_value","balance"}) data.put(k, 0L);
        }

        WidgetState shown() {
            return WidgetState.snapshot(LINK, Json.encode(data), true, wall, elapsed);
        }

        @Override public HttpURLConnection open(URL url) {
            check(url.getHost().equals(HOST) && url.getPort() == 80);
            return new HttpURLConnection(url) {
                String response;
                @Override public void disconnect() {}
                @Override public void connect() { throw new AssertionError(); }
                @Override public boolean usingProxy() { return false; }

                @Override public int getResponseCode() {
                    requests++;
                    String query = url.getQuery();
                    if ("action=syncData".equals(query)) {
                        response = Json.encode(data);
                    } else if ("action=syncPeq".equals(query)) {
                        bankReads++;
                        Map<String,Object> bank = new LinkedHashMap<>();
                        for (String key : new String[]{"peqSelect","peqEnable","msgCount"})
                            bank.put(key, data.get(key));
                        Map<String,Object> row = new LinkedHashMap<>();
                        row.put("name", mismatch && writes != 0 ? "Someone else" : preset);
                        row.put("filters", Arrays.asList());
                        row.put("preamp", 0L);
                        row.put("autoPre", 0L);
                        bank.put("peq", Arrays.asList(row));
                        response = Json.encode(bank);
                    } else {
                        check(query.startsWith("action=setting&") && writes++ == 0);
                        path = query.substring(query.indexOf('&') + 1);
                        String[] pair = path.split("=");
                        check(pair.length == 2);
                        if (!silent) {
                            data.put(pair[0], Long.valueOf(pair[1]));
                            data.put("msgCount", 19L);
                        }
                        response = "Settings updated";
                    }
                    return 200;
                }

                @Override public InputStream getInputStream() {
                    return new ByteArrayInputStream(response.getBytes(UTF_8));
                }
            };
        }
    }

    private static void success(String action, boolean wasOn, String expected) {
        Device device = new Device();
        if (wasOn) device.data.put(action, 1L);
        WidgetState shown = device.shown();
        String saved = shown.encode();
        check(!saved.contains(MAC) && !saved.contains(HOST) && !saved.contains("PCM") && !saved.contains(LINK.identity));
        WidgetState restored = WidgetState.decode(saved, true);
        check(restored.tr && shown.sameReading(restored) && shown.revision.equals(restored.revision));
        check(restored.can(action));
        WidgetState result = device.engine.run(restored, action);
        check("ready".equals(result.status));
        check(device.writes == 1 && expected.equals(device.path));
        String[] pair = expected.split("=");
        check(result.value(pair[0]) == Integer.parseInt(pair[1]));
        check(!restored.revision.equals(result.revision));
        if ("peqEnable=1".equals(expected)) check(device.bankReads == 3);
        int requests = device.requests;
        device.engine.run(restored, action);
        check(device.requests == requests && device.writes == 1);
    }

    private static void reject(String field, Object value, String action) {
        Device device = new Device();
        if (value == null) device.data.remove(field);
        else device.data.put(field, value);
        WidgetState shown = device.shown();
        check(!shown.can(action));
        device.engine.run(shown, action);
        check(device.writes == 0);
    }

    public static void main(String[] args) {
        // The dial displays the current index. Neither old launcher actions
        // nor direct volume values may even start a widget network request.
        for (String action : new String[]{"plus", "minus", "volume", "volume=200"}) {
            Device old = new Device();
            WidgetState shown = old.shown();
            check(shown.value("volume") == 80);
            check(!WidgetState.command(action) && !shown.can(action));
            old.engine.run(shown, action);
            check(old.requests == 0 && old.writes == 0);
        }
        for (String key : EFFECTS) {
            success(key, false, key + "=1");
            success(key, true, key + "=0");
            reject("dsp_enable", 0L, key);
            reject("audio_enable", 0L, key);
            reject("audioFormat", "DSD128", key);
            reject("audioFormat", "PCM 384 kHz", key);
        }
        reject("volume", null, "width_enable");
        reject("output", 1L, "width_enable");
        reject("output", 0L, "crossfeed_enable");
        reject("dacGain", null, "color_enable");
        reject("color_bass_gain", null, "color_enable");
        reject("crossfeed_value", 3L, "crossfeed_enable");
        reject("peqSelect", null, "peqEnable");
        reject("msgCount", null, "width_enable");
        Device fixed = new Device();
        fixed.data.put("output", 0L);
        fixed.data.put("dacVolumeDirect", 1L);
        for (String key : EFFECTS) check(!fixed.shown().can(key));
        for (String action : new String[]{"input", "power", "dacGain", "output", "scene_enable",
                "dsp_enable", "audio_enable", "refresh"}) {
            Device d = new Device();
            check(!d.shown().can(action));
            d.engine.run(d.shown(), action);
            check(d.writes == 0);
        }
        for (String field : new String[]{"mac", "msgCount", "volume", "input", "output", "color_bass_gain"}) {
            Device d = new Device();
            WidgetState shown = d.shown();
            d.data.put(field, "mac".equals(field) ? "02:00:00:00:00:18" : 3L);
            WidgetState result = d.engine.run(shown, "width_enable");
            check(("mac".equals(field) ? "offline" : "changed").equals(result.status));
            check(d.writes == 0);
        }
        for (int i = 0; i < 7; i++) {
            Device d = new Device();
            WidgetState shown = d.shown();
            switch (i) {
                case 0: d.elapsed += WidgetState.MAX_AGE; d.wall += WidgetState.MAX_AGE; break;
                case 1: d.elapsed = 50; break;
                case 2: d.locked = true; break;
                case 3: d.preview = true; break;
                case 4: d.engine.cancel(); break;
                case 5: d.maxReads = 2; break;
                case 6: d.wall -= 1; break;
                default: throw new AssertionError();
            }
            d.engine.run(shown, "color_enable");
            check(d.writes == 0);
        }
        Device d = new Device();
        d.silent = true;
        check("unconfirmed".equals(d.engine.run(d.shown(), "width_enable").status) && d.writes == 1);
        d = new Device();
        d.mismatch = true;
        check("unconfirmed".equals(d.engine.run(d.shown(), "peqEnable").status) && d.writes == 1);
        check(!WidgetState.decode("garbage", false).can("width_enable"));
        check(!d.shown().belongsTo(new X8Link("192.168.1.88", LINK.identity, true, true)));
        WidgetState empty = WidgetState.snapshot(new X8Link(HOST, "", true, true), "{}", false, 1, 1);
        check("unpaired".equals(empty.status) && !empty.can("width_enable"));
        System.out.println("PASS " + assertions + " offline widget checks for paired reads, revision, "
                + "PEQ bank, read-only volume, toggles, stale data, cancelled taps, readback and privacy.");
    }
}
