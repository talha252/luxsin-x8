package com.lab.x8;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.util.LinkedHashMap;
import java.util.Map;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Exercise the dashboard control bridge against in-memory HTTP responses. */
public final class ControlTest {
    private static final String HOST = "192.168.1.42";
    private static final String FORMAT = "PCM 48 kHz";
    private static final String TONE = "color_bass_gain";
    private static int scenarios;

    private static void require(boolean ok) {
        if (!ok) throw new AssertionError("Control scenario " + (scenarios + 1));
    }

    private static Map<String,Object> state() {
        Map<String,Object> a = new LinkedHashMap<>();
        a.put("device", "Luxsin-X8");
        a.put("version", 31L);
        a.put("volume", 75L);
        a.put("msgCount", 199L);
        a.put("audioFormat", FORMAT);
        for (String field : new String[]{"audio_enable", "dsp_enable", "peqEnable", "dacGain",
                "color_enable", "loudness_enable", "width_enable", "crossfeed_enable"})
            a.put(field, 1L);
        for (String field : new String[]{"input", "output", "dacVolumeDirect", "peqSelect", "screenLight",
                "buttonLight", "knob_breathlight", "bt_status", "crossfeed_value", "width_value",
                "color_bass_gain", "color_mid_gain", "color_treble_gain", "loudness_bass_gain",
                "loudness_treble_gain", "loudness_threshold_gain"})
            a.put(field, 0L);
        return a;
    }

    private static final class Device implements X8Client.Connections {
        final String field;
        final long target;
        final Map<String,Object> before = state(), first, last;
        final X8Client client = new X8Client(HOST, "control", this);
        final int[] status = {200,200,200};
        String ack = "Settings updated\n";
        int opened, closed, sent, writes, cancelAt = -1, expiredAt = -1;

        Device() { this(TONE, 0, -12); }

        Device(String field, long from, long target) {
            this.field = field;
            this.target = target;
            before.put(field, from);
            if (field.startsWith("crossfeed_")) before.put("output", 2L);
            first = new LinkedHashMap<>(before);
            last = new LinkedHashMap<>(before);
            last.put("msgCount", 200L);
            last.put(field, target);
            last.put("bt_status", 3L);
            last.put("mac", "private");
            last.put("bt_srcname", "private");
            last.put("bt_title", "private");
            last.put("bt_artist", "private");
        }

        String intent() {
            return "{\"key\":" + Json.encode(field) + ",\"value\":" + target + ",\"before\":" + Json.encode(before) + "}";
        }

        @Override public HttpURLConnection open(URL url) {
            int i = opened++;
            String action = i == 1 ? "setting&" + field + "=" + target : "syncData";
            require(i < 3 && url.toString().equals("http://" + HOST + ":80/dev/info.cgi?action=" + action));
            if (cancelAt == i) client.cancel();
            return new HttpURLConnection(url) {
                @Override public void connect() { throw new AssertionError("Network disabled"); }
                @Override public boolean usingProxy() { return false; }
                @Override public void disconnect() { ++closed; }
                @Override public int getResponseCode() throws SocketTimeoutException {
                    require(i == sent++ && "GET".equals(getRequestMethod()) && !getDoOutput());
                    require(!getInstanceFollowRedirects() && !getUseCaches());
                    require("no-store".equals(getRequestProperty("Cache-Control")));
                    if (i == 1) ++writes;
                    if (status[i] < 0) throw new SocketTimeoutException();
                    return status[i];
                }
                @Override public InputStream getInputStream() {
                    String s = i == 1 ? ack : Json.encode(i == 0 ? first : last);
                    return new ByteArrayInputStream(s.getBytes(UTF_8));
                }
            };
        }

        void test(String error, int count) { test(intent(), error, count); }

        void test(String intent, String error, int count) {
            X8Client.Result result = client.changeControl(intent, () -> sent != expiredAt);
            require(result.ok == (error == null));
            require(result.json.equals(error == null ? X8Protocol.sanitize("state", Json.encode(last)) : Json.encode(error)));
            require(!result.json.contains("private"));
            require(sent == count && opened == closed && writes == (count >= 2 ? 1 : 0));
            require(!client.changeControl(intent, () -> true).ok);
            require(!client.stepVolume("{}", () -> true).ok && sent == count);
            scenarios++;
        }
    }

    private static void range(String key, int low, int high) {
        new Device(key, low, low - 1).test("invalid_data", 0);
        new Device(key, high, high + 1).test("invalid_data", 0);
        new Device(key, high, high).test("invalid_data", 0);
        for (int n = low; n <= high; n++)
            new Device(key, n == low ? high : low, n).test(null, 3);
    }

    public static void main(String[] args) {
        range("input", 0, 5);
        range("screenLight", 0, 2);
        range("buttonLight", 0, 3);
        range("knob_breathlight", 0, 1);
        for (String group : new String[]{"color", "loudness", "crossfeed", "width"})
            range(group + "_enable", 0, 1);
        for (String band : new String[]{"bass", "mid", "treble"}) range("color_" + band + "_gain", -100, 100);
        range("loudness_bass_gain", 0, 100);
        range("loudness_treble_gain", 0, 100);
        range("loudness_threshold_gain", -40, 0);
        range("crossfeed_value", 0, 2);
        range("width_value", 0, 100);

        Device blocked = new Device();
        require(!blocked.client.read().ok && blocked.opened == 0);
        require(!new X8Client("example.invalid", null, blocked).changeControl(blocked.intent(), () -> true).ok);
        require(blocked.opened == 0 && !LockDialSession.readable("control"));
        for (String key : new String[]{"volume", "output", "power", "dacVolumeDirect", "dacGain", "audio_enable",
                "dsp_enable", "peqSelect", "peqEnable", "bt_status", "bt_play", "bt_next", "balance", "screenOff",
                "input&output", "input=3&volume", "INPUT", "width_value\n", "input%00", ""})
            new Device(key, 0, 1).test("invalid_data", 0);
        String request = new Device().intent();
        for (String bad : new String[]{null, "", "[]", "{}", new String(new char[4097]),
                request.replace("-12", "true"), request.replace("-12", "-12.0"),
                request.replace("-12", "\"-12&volume=200\""), request.replace("-12", "null"),
                request.replace("-12", "-12,\"value\":3"), request.replace("-12", "-12,\"volume\":9")})
            new Device().test(bad, "invalid_data", 0);
        for (String key : new String[]{"input", "output", "device", "version", "volume", "dacGain", "dacVolumeDirect",
                "msgCount", "audio_enable", "dsp_enable", "color_enable", TONE}) {
            Device d = new Device();
            d.before.remove(key);
            d.test("invalid_data", 0);
        }
        for (String key : new String[]{"input", TONE}) {
            for (String field : new String[]{"output", "dacVolumeDirect"}) {
                Device d = new Device(key, 0, 1);
                d.before.put(field, 1L);
                d.test("invalid_data", 0);
            }
        }
        for (String format : new String[]{"DSD128", "PCM 352,8 kHz", "384000 Hz"}) {
            Device d = new Device();
            d.before.put("audioFormat", format);
            d.test("invalid_data", 0);
        }
        for (String flag : new String[]{"dsp_enable", "audio_enable"}) {
            Device d = new Device();
            d.before.put(flag, 0L);
            d.test("invalid_data", 0);
        }
        Device speaker = new Device("crossfeed_value", 1, 2);
        speaker.before.put("output", 0L);
        speaker.test("invalid_data", 0);
        Device unknownGain = new Device("color_enable", 0, 1);
        unknownGain.before.remove("color_mid_gain");
        unknownGain.test("invalid_data", 0);
        Device display = new Device("screenLight", 1, 0);
        for (Map<String,Object> a : java.util.Arrays.asList(display.before, display.first, display.last)) {
            a.put("output", 1L);
            a.put("dacVolumeDirect", 1L);
            a.put("dsp_enable", 0L);
        }
        display.test(null, 3);
        Device source = new Device("input", 4, 1);
        source.last.put("audioFormat", "DSD64");
        source.last.put("msgCount", 0L);
        source.first.remove("bt_status");
        source.test(null, 3);

        for (String field : state().keySet()) {
            if (field.equals("bt_status") || field.equals("device") || field.equals("version")) continue;
            Device pre = new Device();
            pre.first.remove(field);
            pre.test("changed", 1);
            Device post = new Device();
            post.last.remove(field);
            post.test("unconfirmed", 3);
        }
        for (String key : new String[]{"version", "volume", "input", "output", "dacGain", "dacVolumeDirect",
                "peqEnable", "color_mid_gain", TONE}) {
            Device pre = new Device();
            pre.first.put(key, Long.valueOf(0).equals(pre.before.get(key)) ? 1L : 0L);
            pre.test("changed", 1);
            Device post = new Device();
            post.last.put(key, pre.first.get(key));
            post.test("unconfirmed", 3);
        }
        Device stale = new Device();
        stale.first.put("msgCount", 198L);
        stale.test("changed", 1);
        Device wrong = new Device();
        wrong.first.put("device", "Other");
        wrong.test("wrong_device", 1);
        Device replaced = new Device();
        replaced.last.put("device", "Other");
        replaced.test("wrong_device", 3);
        Device noAck = new Device();
        noAck.ack = "unknown";
        noAck.test(null, 3);
        Device badAck = new Device();
        badAck.status[1] = -1;
        badAck.last.put(TONE, 0L);
        badAck.test("unconfirmed", 3);
        for (int i = 0; i <= 3; ++i) {
            Device paused = new Device();
            paused.expiredAt = i;
            paused.test("paused", i);
            if (i == 3) break;
            Device cancelled = new Device();
            cancelled.cancelAt = i;
            cancelled.test("paused", i);
        }
        for (int status : new int[]{-1, 302, 503}) {
            Device offline = new Device();
            offline.status[0] = status;
            offline.test(status < 0 ? "timeout" : "http", 1);
            Device lost = new Device();
            lost.status[2] = status;
            lost.test("unconfirmed", 3);
        }
        for (String key : new String[]{"bt_status", "knob_breathlight", "buttonLight"})
            for (String value : new String[]{"null", "true", "\"private\"", "1.5", "-1", "4294967296"}) {
                String body = "{\"device\":\"Luxsin-X8\",\"version\":31," + Json.encode(key) + ":" + value + "}";
                require(!X8Protocol.sanitize("state", body).contains(key));
            }
        System.out.println("Control checks passed: " + scenarios + " simulated transactions");
    }
}
