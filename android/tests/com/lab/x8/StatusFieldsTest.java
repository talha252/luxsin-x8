package com.lab.x8;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import static java.nio.charset.StandardCharsets.UTF_8;

/** All fixtures are synthetic. Bluetooth labels belong only to the on-demand view. */
public final class StatusFieldsTest {
    private static final String MAC = "02:00:00:01:02:03";
    private static final String[] LABELS = {"bt_srcname", "bt_title", "bt_artist"};
    private static int checks;

    private static void check(boolean ok) {
        if (!ok) throw new AssertionError("Status assertion " + (checks + 1));
        checks++;
    }

    private static Map<String,Object> status() {
        Map<String,Object> result = new LinkedHashMap<>();
        result.put("device", "Luxsin-X8");
        result.put("version", 31L);
        return result;
    }

    private static Map<?,?> view(String kind, Map<?,?> raw) {
        return (Map<?,?>) Json.parse(X8Protocol.sanitize(kind, raw, false));
    }

    private static void preflightFails(String kind, Map<?,?> raw) {
        try {
            X8Protocol.sanitize(kind, raw, true);
            throw new AssertionError("Malformed field permitted at preflight");
        } catch (IllegalArgumentException expected) { checks++; }
    }

    private static void bounds(String field, int min, int max, boolean strict) {
        String key = field.equals("bootsound") ? "bootSound" : field;
        Map<String,Object> data = status();
        for (int value : new int[]{min, (min + max) / 2, max}) {
            data.put(field, (long)value);
            check(Long.valueOf(value).equals(view("state", data).get(key)));
        }
        for (Object invalid : new Object[]{min - 1L, max + 1L, null, 0.5, "1", Collections.emptyList()}) {
            data.put(field, invalid);
            check(!view("state", data).containsKey(key));
            if (strict) preflightFails("state", data);
        }
    }

    private static void statusFields() {
        // The 53 public fields in common status exclude the hardware ID and three personal labels.
        Map<String,Object> state = status();
        state.put("audioFormat", "PCM 48 kHz");
        for (String key : ("language volume soundStep input output msgCount screenLight screenOff autoHome "
                + "sleep vu vu_count vuSensor buttonLight knob_breathlight pcm dreMode dacGain balance xlr "
                + "dacVolumeDirect dacImpedance hdmimutepolar hdmiType uac_ver dsp_enable audio_enable "
                + "peqEnable peqSelect effect_enable effect_value width_enable width_value scene_enable "
                + "scene_value crossfeed_enable crossfeed_value color_enable color_bass_gain color_mid_gain "
                + "color_treble_gain loudness_enable loudness_bass_gain loudness_treble_gain "
                + "loudness_threshold_gain led_enable led_red led_green led_blue bt_status").split(" "))
            state.put(key, 0L);
        check(state.size() == 53);
        state.put("input", 4L);
        state.put("bt_status", 1L);
        state.put("vu_count", 16L);
        Map<String,Object> raw = new LinkedHashMap<>(state);
        raw.put("mac", MAC);
        for (String key : LABELS) raw.put(key, "private");
        raw.put("extra", "unrelated");
        raw.put("peq", Collections.emptyList());
        check(view("state", raw).equals(state));
        check(view("sync", raw).get("state").equals(state));
        check(!X8Protocol.sanitize("sync", raw, true).contains("private"));

        for (String field : new String[]{"led_red", "led_green", "led_blue"}) bounds(field, 0, 255, false);
        for (String field : new String[]{"xlr", "hdmimutepolar", "led_enable"}) bounds(field, 0, 1, false);
        bounds("language", 0, 2, false);
        bounds("autoHome", 0, 3, false);
        bounds("sleep", 0, 4, false);
        bounds("screenOff", 0, 4, false);
        bounds("vu", 0, 15, false);
        bounds("vuSensor", -40, 40, false);
        bounds("hdmiType", 0, 7, false);
        bounds("vu_count", 0, 16, true);
        bounds("buttonShort", 0, 2, true);
        bounds("bootSound", 0, 10, true);
        bounds("bootsound", 0, 10, true);

        raw.put("bootsound", 7L);
        raw.put("bootSound", 7L);
        check(view("state", raw).get("bootSound").equals(7L));
        check(!view("state", raw).containsKey("bootsound"));
        raw.put("bootSound", 4L);
        check(!view("state", raw).containsKey("bootSound"));
        preflightFails("state", raw);
    }

    private static void optionalTelemetry() {
        bounds("crossfeed_custom_fc", 500, 1000, false);
        bounds("crossfeed_custom_gain", 10, 150, false);
        bounds("hearing_enable", 0, 1, false);
        bounds("hearing_select", 0, 255, false);
        bounds("hpMaxVolume", 0, 10, false);
        bounds("hpStartupVolume", 0, 7, false);

        Map<String,Object> data = status();
        data.put("version", 29L);
        data.put("crossfeed_value", 3L);
        data.put("crossfeed_custom_fc", 700L);
        data.put("crossfeed_custom_gain", 45L);
        data.put("hearing_enable", 1L);
        data.put("hearing_select", 2L);
        data.put("hpMaxVolume", 3L);
        data.put("hpStartupVolume", 4L);
        data.put("hearing_data", Collections.singletonList(Collections.singletonMap("n", "private")));
        check(view("state", data).size() == 2);
        data.put("version", 30L);
        Map<?,?> mid = view("state", data);
        check(mid.size() == 7 && mid.get("crossfeed_value").equals(3L));
        check(!mid.containsKey("hpMaxVolume") && !mid.containsKey("hpStartupVolume"));
        data.put("version", 31L);
        Map<?,?> current = view("state", data);
        check(current.size() == 9 && current.get("hpMaxVolume").equals(3L)
                && current.get("hpStartupVolume").equals(4L));
        check(!current.containsKey("hearing_data") && !Json.encode(current).contains("private"));
        data.put("crossfeed_value", 4L);
        check(!view("state", data).containsKey("crossfeed_value"));
    }

    private static X8Client.Result read(Map<?,?> data, String pin) {
        byte[] reply = Json.encode(data).getBytes(UTF_8);
        X8Client client = new X8Client("192.168.1.40", "bluetooth", url -> {
            check(url.getFile().equals("/dev/info.cgi?action=syncData"));
            return new HttpURLConnection(url) {
                @Override public void connect() { throw new AssertionError("Network disabled"); }
                @Override public void disconnect() {}
                @Override public boolean usingProxy() { return false; }
                @Override public int getResponseCode() {
                    check("GET".equals(getRequestMethod()) && !getInstanceFollowRedirects() && !getUseCaches());
                    return 200;
                }
                @Override public InputStream getInputStream() { return new ByteArrayInputStream(reply); }
            };
        }).pin(pin);
        return client.read();
    }

    private static void bluetooth() {
        Map<String,Object> raw = status();
        raw.put("mac", MAC);
        raw.put("msgCount", 19L);
        raw.put("volume", 80L);
        raw.put("flag", "private");
        raw.put("bt_srcname", "Phone");
        raw.put("bt_title", "Ölçüm 🎧");
        raw.put("bt_artist", "乐队");
        for (Object source : new Object[]{0L, 1L, 2L, 3L, 4L, 5L, 6L, null, "4"}) {
            raw.put("input", source);
            for (Object code : new Object[]{0L, 1L, 2L, 3L, 4294967295L, null, true, 1.5, "1"}) {
                raw.put("bt_status", code);
                boolean show = Long.valueOf(4).equals(source) && Arrays.asList(1L, 2L).contains(code);
                Map<?,?> data = view("bluetooth", raw);
                for (String key : LABELS) check(data.containsKey(key) == show);
                check(!data.containsKey("mac") && !data.containsKey("flag") && !data.containsKey("volume"));
            }
        }
        raw.put("input", 4L);
        raw.put("bt_status", 2L);
        preflightFails("bluetooth", raw);
        String pin = X8Identity.digest(MAC);
        X8Client.Result ok = read(raw, pin);
        check(ok.ok && !ok.json.contains(MAC) && !ok.json.contains(pin));
        Map<?,?> data = (Map<?,?>)Json.parse(ok.json);
        for (String key : LABELS) check(data.get(key).equals(raw.get(key)));
        check(data.size() == 8 && data.get("msgCount").equals(19L));

        StringBuilder longText = new StringBuilder();
        for (int i = 0; i < 150; i++) longText.append("🎧");
        raw.put("bt_title", longText.toString());
        raw.put("bt_artist", "A\nB\tC\u2028D\u202eE</script>");
        raw.put("bt_srcname", " \r\u0000 ");
        Map<?,?> labels = view("bluetooth", raw);
        String title = (String)labels.get("bt_title");
        check(title.codePointCount(0, title.length()) == 128);
        check(labels.get("bt_artist").equals("A B C D E /script"));
        check(!labels.containsKey("bt_srcname"));
        for (String key : LABELS) raw.put(key, Collections.singletonMap("x", "private"));
        check(!Json.encode(view("bluetooth", raw)).contains("private"));

        raw.put("mac", "02:00:00:01:02:04");
        check(read(raw, pin).json.equals("\"wrong_device\""));
        raw.remove("mac");
        check(read(raw, pin).json.equals("\"wrong_device\""));
        raw.put("device", "Not an X8");
        check(read(raw, "").json.equals("\"wrong_device\""));
    }

    public static void main(String[] args) {
        statusFields();
        optionalTelemetry();
        bluetooth();
        System.out.println("PASS " + checks + " status fields and on-demand Bluetooth checks. Zero live requests.");
    }
}
