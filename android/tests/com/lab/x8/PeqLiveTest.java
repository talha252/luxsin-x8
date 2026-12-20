package com.lab.x8;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.net.URLDecoder;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.GZIPOutputStream;

import static java.nio.charset.StandardCharsets.UTF_8;

/** In-memory CGI only. Verify decoded form bytes and the independent combined readback. */
public final class PeqLiveTest {
    private static final String HOST = "192.168.12.5";
    private static final String NORMAL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    private static final String CUSTOM = "KLMPQRSTUVWXYZABCGHdefIJjkNOlmnopqrstuvwxyzabcghiDEF34501289+67/";
    private static int scenarios;

    private static void check(boolean ok) {
        if (!ok) throw new AssertionError("Live EQ scenario " + (scenarios + 1));
    }

    private static Map<String,Object> map(Object... entries) {
        Map<String,Object> result = new LinkedHashMap<>();
        for (int i = 0; i < entries.length; i += 2) result.put((String) entries[i], entries[i+1]);
        return result;
    }

    @SuppressWarnings("unchecked")
    private static Map<String,Object> copy(Map<String,Object> src) {
        return (Map<String,Object>) Json.parse(Json.encode(src));
    }

    private static Map<String,Object> curve(String name, Object type, double preamp) {
        return map("name", name, "autoPre", 0L, "canDel", 1L, "preamp", preamp, "filters",
                Arrays.asList(map("fc", 85.0, "gain", 2.1, "q", 1.12, "type", type)));
    }

    private static Map<String,Object> deviceState() {
        Map<String,Object> stock = map("name", "Factory", "canDel", 0L, "autoPre", 0L,
                "preamp", 0.0, "filters", new ArrayList<>());
        Map<String,Object> shelf = curve("Gül", "LOW_SHELF", -1);
        shelf.put("autoPre", 1L);
        shelf.put("model", "This model");
        return map("device", "Luxsin-X8", "version", 31L, "msgCount", 7L, "volume", 80L,
                "output", 0L, "input", 1L, "dacVolumeDirect", 0L, "dacGain", 2L,
                "audioFormat", "PCM 44.1 kHz · 24 bit", "audio_enable", 1L, "dsp_enable", 1L,
                "peqEnable", 1L, "peqSelect", 0L, "bt_status", 0L, "bt_title", "private",
                "peq", new ArrayList<>(Arrays.asList(stock, shelf, curve("Boom", "PEAKING", -3))));
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String,Object>> rows(Map<String,Object> state) {
        return (List<Map<String,Object>>) state.get("peq");
    }

    @SuppressWarnings("unchecked")
    private static Map<String,Object> band(Map<String,Object> preset) {
        return (Map<String,Object>) ((List<?>) preset.get("filters")).get(0);
    }

    private static String translate(String text, String from, String to) {
        StringBuilder result = new StringBuilder();
        for (char c : text.toCharArray()) result.append(c == '=' ? '=' : to.charAt(from.indexOf(c)));
        return result.toString();
    }

    private static byte[] syncResponse(Map<String,Object> state) throws IOException {
        Map<String,Object> raw = copy(state);
        for (Map<String,Object> preset : rows(raw)) preset.put("filters", Json.encode(preset.get("filters")));
        String encoded = Base64.getEncoder().encodeToString(Json.encode(raw).getBytes(UTF_8));
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (GZIPOutputStream gzip = new GZIPOutputStream(out)) {
            gzip.write(translate(encoded, NORMAL, CUSTOM).getBytes(UTF_8));
        }
        return out.toByteArray();
    }

    static final class Device implements X8Client.Connections {
        final Map<String,Object> observed = deviceState(), first = copy(observed), last = copy(observed);
        final int[] status = {200, 200, 200};
        final X8Client client = new X8Client(HOST, "liveEq", this);
        final ByteArrayOutputStream posted = new ByteArrayOutputStream();
        int opened, closed, sent, backed, cancelAt = -1, expireAt = -1;
        boolean backup = true, expireOnBackup, expireOnOutput, current = true;
        String selection;
        String[] archive = {"", ""};

        Device() {
            last.put("msgCount", 8L);
            last.put("bt_status", 65L);
        }

        Device set(String key, Object value) {
            for (Map<String,Object> state : Arrays.asList(observed, first, last)) state.put(key, value);
            return this;
        }

        String request(String op, Object... fields) {
            Map<String,Object> intent = map(fields);
            String raw = Json.encode(observed);
            intent.put("op", op);
            intent.put("state", Json.parse(X8Protocol.sanitize("state", raw)));
            intent.put("bank", Json.parse(X8Protocol.sanitize("peq", raw)));
            return Json.encode(intent);
        }

        public HttpURLConnection open(URL url) {
            int i = opened++;
            String endpoint = i != 1 ? "?action=sync" : selection == null ? "" :
                    "?action=setting&peqSelect=" + selection;
            check(i <= 2 && url.toString().equals("http://" + HOST + ":80/dev/info.cgi" + endpoint));
            if (i == 1) check(backed == 1);
            if (i == cancelAt) client.cancel();
            return new HttpURLConnection(url) {
                @Override public void connect() { throw new AssertionError("Network disabled"); }
                @Override public boolean usingProxy() { return false; }
                @Override public void disconnect() { ++closed; }
                @Override public OutputStream getOutputStream() {
                    check(i == 1 && selection == null && posted.size() == 0);
                    check("application/x-www-form-urlencoded; charset=UTF-8".equals(getRequestProperty("Content-Type")));
                    if (expireOnOutput) current = false;
                    return posted;
                }
                @Override public int getResponseCode() throws IOException {
                    check(i == sent++ && !getUseCaches() && !getInstanceFollowRedirects());
                    boolean post = i == 1 && selection == null;
                    check(getRequestMethod().equals(post ? "POST" : "GET") && getDoOutput() == post);
                    check("no-store".equals(getRequestProperty("Cache-Control")));
                    check(getConnectTimeout() == 2000 && getReadTimeout() == 3200);
                    if (post) check(posted.size() > 0 && fixedContentLength == posted.size());
                    if (status[i] == -1) throw new SocketTimeoutException();
                    return status[i];
                }
                @Override public InputStream getInputStream() throws IOException {
                    if (i == 1) return new ByteArrayInputStream(new byte[0]);
                    return new ByteArrayInputStream(syncResponse(i == 0 ? first : last));
                }
            };
        }

        Map<?,?> command() {
            String form = new String(posted.toByteArray(), UTF_8);
            check(form.matches("json=(?:[a-zA-Z0-9]|%2B|%2F|%3D)+"));
            try {
                String custom = URLDecoder.decode(form.substring(5), "UTF-8");
                String normal = translate(custom, CUSTOM, NORMAL);
                return (Map<?,?>) Json.parse(new String(Base64.getDecoder().decode(normal), UTF_8));
            } catch (IOException impossible) {
                throw new AssertionError(impossible);
            }
        }

        void run(String request, String error, int expectedSends) {
            X8Client.Result result = client.liveEq(request, () -> current && sent != expireAt, () -> {
                check(sent == 1 && opened == 1 && closed == 1 && ++backed == 1);
                if (expireOnBackup) current = false;
                return backup;
            }, () -> archive);
            String expected = error == null ? X8Protocol.sanitize("sync", Json.encode(last)) : Json.encode(error);
            if (result.ok != (error == null) || !result.json.equals(expected))
                throw new AssertionError("Scenario " + (scenarios + 1) + " expected " + expected + " got " + result.json);
            X8Client.EqReceipt receipt = client.eqReceipt();
            check((receipt != null) == result.ok);
            if (receipt != null) {
                Map<?,?> pair = (Map<?,?>) Json.parse(result.json);
                check(receipt.state.equals(Json.encode(pair.get("state"))));
                check(receipt.bank.equals(Json.encode(pair.get("bank"))));
                check(Long.valueOf(receipt.output).equals(((Map<?,?>) pair.get("state")).get("output")));
            }
            check(!result.json.contains("private") && sent == expectedSends && opened == closed);
            if (expectedSends < 2 || selection != null) check(posted.size() == 0);
            check(client.liveEq(request, () -> true).json.equals("\"busy\""));
            check(client.changeControl("{}", () -> true).json.equals("\"busy\"") && sent == expectedSends);
            scenarios++;
        }

        void reject(String op, Object... fields) { run(request(op, fields), "invalid_data", 0); }
    }

    private static void successes() {
        Device d = new Device();
        Map<String,Object> manual = curve("New curve", 4L, -2.1);
        d.run(d.request("audition", "preset", manual), null, 3);
        Map<String,Object> applied = curve("Factory", 4L, -2.1);
        applied.put("canDel", 0L);
        check(d.command().equals(map("peqApply", applied)));

        d = new Device();
        d.run(d.request("restore"), null, 3);
        check(d.command().equals(map("peqApply", rows(d.observed).get(0))));

        d = new Device().set("output", 2L).set("dacVolumeDirect", 1L).set("peqSelect", 1L);
        d.run(d.request("restore"), null, 3);
        Map<String,Object> expected = copy(rows(d.observed).get(1));
        band(expected).put("type", 5L);
        check(d.command().equals(map("peqApply", expected)));

        d = new Device();
        rows(d.observed).get(0).put("filters", Collections.singletonList(map("type", "10")));
        rows(d.first).get(0).put("filters", Collections.singletonList(map("type", 10L)));
        rows(d.last).get(0).put("filters", Collections.singletonList(map("type", "BYPASS")));
        band(rows(d.first).get(2)).put("type", 4L);
        band(rows(d.last).get(2)).put("type", "4");
        d.run(d.request("audition", "preset", rows(d.observed).get(1)), null, 3);
        expected = copy(rows(d.observed).get(1));
        band(expected).put("type", 5L);
        expected.put("canDel", 0L);
        expected.put("name", "Factory");
        check(d.command().equals(map("peqApply", expected)));

        d = new Device();
        rows(d.last).add(curve("New curve", "PEAKING", -2.1));
        d.run(d.request("create", "preset", manual), null, 3);
        check(d.command().equals(map("peqChange", manual)));

        for (String key : new String[]{"brand", "model", "target", "form"}) {
            d = new Device();
            expected = curve("Gül 🎧 & 新 / A+", 5L, -1);
            expected.put("autoPre", 1L);
            expected.put(key, "é");
            rows(d.last).add(0, expected);
            d.run(d.request("create", "preset", expected), null, 3);
            check(d.command().equals(map("peqChange", expected)));
        }
        d = new Device().set("peqSelect", 1L).set("version", 29L);
        rows(d.last).get(1).put("name", "New title");
        d.run(d.request("rename", "slot", 1L, "name", "New title"), null, 3);
        check(d.command().equals(map("peqRename", map("oldName", "Gül", "newName", "New title"))));

        d = new Device().set("peqSelect", 2L);
        rows(d.last).remove(1);
        d.last.put("peqSelect", 1L);
        d.run(d.request("delete", "slot", 1L), null, 3);
        check(d.command().equals(map("peqRemove", Collections.singletonList("Gül"))));

        d = new Device();
        rows(d.last).add(0, rows(d.last).remove(2));
        d.last.put("peqSelect", 1L);
        d.run(d.request("move", "slot", 2L, "to", 0L), null, 3);
        check(d.command().equals(map("peqSoft", Arrays.asList("Boom", "Factory", "Gül"), "peqSelect", 1L)));

        d = new Device().set("peqEnable", 0L);
        d.selection = "2";
        d.last.put("peqSelect", 2L);
        d.run(d.request("select", "slot", 2L), null, 3);
    }

    private static void manualShelves() {
        for (long type : new long[]{5, 6}) {
            Map<String,Object> shelf = curve("Shelf", type, -2.1);
            band(shelf).put("q", 0.70);
            Device d = new Device();
            d.run(d.request("audition", "preset", shelf), null, 3);
            Map<String,Object> applied = copy(shelf);
            applied.put("name", "Factory");
            applied.put("canDel", 0L);
            check(d.command().equals(map("peqApply", applied)));

            band(shelf).put("q", 0.71);
            new Device().reject("audition", "preset", shelf);
            new Device().reject("create", "preset", shelf);
            shelf.put("preamp", -2.2);
            d = new Device();
            rows(d.last).add(shelf);
            d.run(d.request("create", "preset", shelf), null, 3);
            check(d.command().equals(map("peqChange", shelf)));

            for (double q : new double[]{0.09, 0.701, 0.72, 1.12}) {
                Map<String,Object> invalid = copy(shelf);
                band(invalid).put("q", q);
                new Device().reject("create", "preset", invalid);
                new Device().reject("audition", "preset", invalid);
            }
            for (Map.Entry<String,Object> field : map("fc", 85.5, "gain", 2.01, "type", 3L).entrySet()) {
                Map<String,Object> invalid = copy(shelf);
                band(invalid).put(field.getKey(), field.getValue());
                new Device().reject("create", "preset", invalid);
            }

            shelf.put("preamp", 0.0);
            band(shelf).put("gain", -1.0);
            new Device().reject("audition", "preset", shelf);
            band(shelf).put("gain", 0.0);
            d = new Device();
            d.run(d.request("audition", "preset", shelf), null, 3);
        }

        // +2.1 dB peak, +1.3 dB low shelf and a high shelf cut. The cut
        // supplies no headroom and both Q 0.71 shelves require a reserve.
        Map<String,Object> mix = curve("Mixed", 4L, -3.5);
        mix.put("filters", Arrays.asList(band(mix),
                map("type", 5L, "fc", 120.0, "gain", 1.3, "q", 0.71),
                map("type", 6L, "fc", 8000.0, "gain", -2.0, "q", 0.71)));
        new Device().reject("create", "preset", mix);
        mix.put("preamp", -3.6);
        Device d = new Device();
        rows(d.last).add(mix);
        d.run(d.request("create", "preset", mix), null, 3);
        check(d.command().equals(map("peqChange", mix)));
    }

    private static void rejected() {
        Map<String,Object> manual = curve("New", 4L, -2.1);
        new Device().reject("replace", "slot", 2L, "preset", manual);
        new Device().reject("peqChange", "preset", manual);
        new Device().reject("create", "slot", 1L, "preset", manual);
        new Device().reject("restore", "preset", manual);
        new Device().reject("delete", "slot", 0L);
        new Device().set("peqSelect", 1L).reject("delete", "slot", 1L);
        new Device().reject("rename", "slot", 0L, "name", "Title");
        new Device().reject("move", "slot", 0L, "to", 1L);
        new Device().reject("move", "slot", 1L, "to", 1L);
        new Device().reject("move", "slot", 1L, "to", 3L);
        new Device().reject("select", "slot", 0L);
        new Device().reject("select", "slot", -1L);
        new Device().reject("select", "slot", "1&volume=200");
        Device d = new Device().set("version", 28L);
        d.run(d.request("rename", "slot", 1L, "name", "Name"), "unsupported", 0);
        d = new Device().set("version", 28L);
        d.run(d.request("move", "slot", 1L, "to", 2L), "unsupported", 0);
        for (String name : new String[]{"", " ", " Factory", "BooM", "GÜL", "gu\u0308l", "Ｂooｍ",
                "Boom\u00a0", "Title\n", "abc\u202e", String.join("", Collections.nCopies(81, "X"))}) {
            new Device().reject("rename", "slot", 1L, "name", name);
            new Device().reject("create", "preset", curve(name, 4L, -2.1));
        }
        d = new Device();
        rows(d.observed).get(1).put("name", " Factory ");
        d.reject("delete", "slot", 1L);
        d = new Device();
        for (int n = 3; n < 50; ++n) rows(d.observed).add(curve("Row " + n, 4L, -2.1));
        d.reject("create", "preset", manual);
        for (String field : new String[]{"autoPre", "canDel", "preamp"}) {
            d = new Device();
            rows(d.observed).get(1).remove(field);
            d.reject("restore");
        }
        for (String field : new String[]{"peqEnable", "dsp_enable", "audio_enable"}) {
            new Device().set(field, 0L).reject("audition", "preset", manual);
            new Device().set(field, 0L).reject("restore");
        }
        for (String fmt : new String[]{"DSD64", "PCM 48 kHz DSD128", "PCM 384kHz", "48 kHz", "PCM",
                "PCM 48 kHz 96 kHz", "PCM 800Hz", "Unknown"}) {
            new Device().set("audioFormat", fmt).reject("audition", "preset", manual);
        }
        for (long output : new long[]{1L, 3L}) new Device().set("output", output).reject("delete", "slot", 1L);
        for (long fixed : new long[]{1L, 2L}) new Device().set("dacVolumeDirect", fixed).reject("restore");
        for (String field : new String[]{"input", "volume", "dacGain", "msgCount", "dacVolumeDirect"}) {
            d = new Device();
            d.observed.remove(field);
            d.reject("restore");
        }
        for (Map.Entry<String,Object> corrupt : map("type", 5L, "fc", 19L, "gain", 2.11, "q", 1.111,
                "extra", "no").entrySet()) {
            Map<String,Object> invalid = copy(manual);
            band(invalid).put(corrupt.getKey(), corrupt.getValue());
            new Device().reject("audition", "preset", invalid);
            new Device().reject("create", "preset", invalid);
        }
        for (double n : new double[]{0.09, 10.01, -1}) {
            Map<String,Object> invalid = copy(manual);
            band(invalid).put("q", n);
            new Device().reject("create", "preset", invalid);
        }
        for (double n : new double[]{19, 20.5, 20001}) {
            Map<String,Object> invalid = copy(manual);
            band(invalid).put("fc", n);
            new Device().reject("audition", "preset", invalid);
        }
        for (double n : new double[]{-15.1, -2.11, -2, 0, 2.1})
            new Device().reject("create", "preset", curve("Manual", 4L, n));
        Map<String,Object> invalid = copy(manual);
        invalid.put("filters", Collections.nCopies(2, band(manual)));
        new Device().reject("audition", "preset", invalid);
        invalid.put("filters", Collections.nCopies(11, band(manual)));
        new Device().reject("create", "preset", invalid);
        invalid = copy(manual);
        invalid.put("volume", 180L);
        new Device().reject("create", "preset", invalid);
        d = new Device().set("audioFormat", "PCM 32kHz").set("peqSelect", 1L);
        band(rows(d.observed).get(1)).put("fc", 16000L);
        d.reject("audition", "preset", manual);
        d = new Device().set("audioFormat", "PCM 32kHz");
        invalid = copy(manual);
        band(invalid).put("fc", 16000L);
        d.reject("audition", "preset", invalid);
    }

    private static void consistency() {
        for (Map.Entry<String,Object> change : map("input", 0L, "output", 2L, "volume", 81L,
                "dacGain", 1L, "dacVolumeDirect", 1L, "audioFormat", "PCM 96kHz", "peqSelect", 1L,
                "peqEnable", 0L, "version", 30L, "dsp_enable", 0L, "audio_enable", 0L).entrySet()) {
            Device d = new Device();
            d.first.put(change.getKey(), change.getValue());
            d.run(d.request("restore"), "changed", 1);
            check(d.backed == 0);
            d = new Device();
            d.last.put(change.getKey(), change.getValue());
            d.run(d.request("restore"), "unconfirmed", 3);
        }
        for (Map.Entry<String,Object> change : map("name", "other", "canDel", 0L, "preamp", -4,
                "autoPre", 1L, "model", "new", "filters", Collections.emptyList()).entrySet()) {
            Device d = new Device();
            rows(d.first).get(2).put(change.getKey(), change.getValue());
            d.run(d.request("delete", "slot", 1L), "changed", 1);
            check(d.backed == 0);
            d = new Device();
            rows(d.last).get(2).put(change.getKey(), change.getValue());
            d.run(d.request("restore"), "unconfirmed", 3);
        }
        Device d = new Device();
        d.first.put("msgCount", 9L);
        d.run(d.request("delete", "slot", 1L), "changed", 1);
        d = new Device();
        d.first.put("device", "Other");
        d.run(d.request("restore"), "wrong_device", 1);
        d = new Device();
        d.last.put("device", "Other");
        d.run(d.request("restore"), "wrong_device", 3);
        d = new Device();
        d.run(d.request("rename", "slot", 1L, "name", "Renamed"), "unconfirmed", 3);
        d = new Device();
        rows(d.last).add(0, rows(d.last).remove(2)); // wrong active row
        d.run(d.request("move", "slot", 2L, "to", 0L), "unconfirmed", 3);
        Map<String,Object> saved = curve("New", 4L, -2.1);
        d = new Device();
        rows(d.last).set(1, saved); // overwrite on firmware side
        d.run(d.request("create", "preset", saved), "unconfirmed", 3);
        d = new Device();
        rows(d.last).add(saved);
        rows(d.last).get(0).put("name", "Unexpected");
        d.run(d.request("create", "preset", saved), "unconfirmed", 3);
        d = new Device();
        rows(d.last).add(saved);
        d.last.put("peqSelect", 1L);
        d.run(d.request("create", "preset", saved), "unconfirmed", 3);
        d = new Device();
        rows(d.last).add(curve("New", 4L, -3));
        d.run(d.request("create", "preset", saved), "unconfirmed", 3);
    }

    private static void lifecycle() {
        for (int i = 0; i <= 2; i++) {
            Device d = new Device();
            d.cancelAt = i;
            d.run(d.request("restore"), "paused", i);
            d = new Device();
            d.expireAt = i;
            d.run(d.request("restore"), "paused", i);
        }
        Device d = new Device();
        d.expireAt = 3;
        d.run(d.request("restore"), "paused", 3);
        d = new Device();
        d.backup = false;
        d.run(d.request("delete", "slot", 1L), "backup", 1);
        d = new Device();
        d.expireOnBackup = true;
        d.run(d.request("restore"), "paused", 1);
        d = new Device();
        d.expireOnOutput = true;
        d.run(d.request("restore"), "paused", 1);
        for (int status : new int[]{-1, 302, 500}) {
            d = new Device();
            d.status[0] = status;
            d.run(d.request("restore"), status == -1 ? "timeout" : "http", 1);
            d = new Device();
            d.status[1] = status;
            d.run(d.request("restore"), "unconfirmed", 3);
            d = new Device();
            d.status[2] = status;
            d.run(d.request("restore"), "unconfirmed", 3);
        }
        d = new Device();
        d.status[1] = -1;
        rows(d.last).remove(1);
        d.run(d.request("delete", "slot", 1L), null, 3);
        d = new Device();
        check("\"invalid_host\"".equals(new X8Client("8.8.8.8", "liveEq", d)
                .liveEq(d.request("restore"), () -> true).json) && d.opened == 0);
        check(!new X8Client(HOST, "sync", d).read().ok && d.opened == 0);
        d.run("{\"op\":\"restore\",\"op\":\"audition\"}", "invalid_data", 0);
    }

    private static void recovery() {
        Map<String,Object> archived = curve("Deleted", "HIGH_SHELF", -1);
        archived.put("autoPre", 1L);
        archived.put("target", "House");
        String backup = Json.encode(map("at", 147L, "bank", map("peq", Arrays.asList(archived),
                "msgCount", 6L, "peqSelect", 0L, "peqEnable", 1L)));
        Map<String,Object> desired = copy(archived);
        desired.put("name", "Recovered");
        band(desired).put("type", 6L);
        new Device().reject("create", "preset", desired);
        new Device().reject("audition", "preset", desired, "archive", backup);
        Device d = new Device();
        d.archive[1] = backup;
        rows(d.last).add(desired);
        d.run(d.request("create", "preset", desired), null, 3);
        check(d.command().equals(map("peqChange", desired)));
        d = new Device();
        d.archive[0] = backup;
        d.run(d.request("audition", "preset", desired), null, 3);
        d = new Device();
        d.archive[0] = backup;
        band(desired).put("gain", 2.2);
        d.reject("create", "preset", desired);
    }

    public static void main(String[] args) {
        successes();
        manualShelves();
        rejected();
        consistency();
        lifecycle();
        recovery();
        System.out.println("PASS " + scenarios + " live EQ transactions. Zero live requests.");
    }
}
