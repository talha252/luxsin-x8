package com.lab.x8;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Simulate the entire three-request volume transaction without network access. */
public final class VolumeStepTest {
    private static final String HOST = "192.168.1.42";
    private static final String SYNC = "/dev/info.cgi?action=syncData";
    private static final String WRITE = "/dev/info.cgi?action=setting&volume=";
    private static final String DEVICE = "\"device\":\"Luxsin-X8\",\"private\":\"ignored\",";
    private static final String ROUTE = "\"version\":31,\"input\":4,\"output\":0,";
    private static final String[] OPTIONAL = {
            "\"dacGain\":2,", "\"dacVolumeDirect\":0,", "\"msgCount\":199,", "\"soundStep\":3,"};
    private static final String PATH = ROUTE + String.join("", OPTIONAL);
    private static final String REQUEST = "{" + PATH + "\"volume\":75,\"direction\":1}";
    private static final String BEFORE = "{" + DEVICE + PATH + "\"volume\":75}";
    private static final String AFTER = BEFORE.replace("199", "200").replace(":75", ":76");
    private static int scenarios;

    private static void require(boolean condition) {
        if (!condition) throw new AssertionError("Volume scenario " + (scenarios + 1));
    }

    static final class Device implements X8Client.Connections {
        final X8Client client = new X8Client(HOST, null, this);
        final String[] body = {BEFORE, "Settings updated\r\n", AFTER};
        final int[] response = {200, 200, 200};
        int sent, opened, closed, writes, next = 76, cancelAt = -1, staleAt = -1;

        @Override public HttpURLConnection open(URL url) {
            int at = opened++;
            require(at < 3);
            require(url.toString().equals("http://" + HOST + ":80" + (at == 1 ? WRITE + next : SYNC)));
            if (cancelAt == at) client.cancel();
            return new HttpURLConnection(url) {
                @Override public void connect() { throw new AssertionError("Live network disabled"); }
                @Override public boolean usingProxy() { return false; }
                @Override public void disconnect() { ++closed; }
                @Override public int getResponseCode() throws SocketTimeoutException {
                    require(at == sent++ && "GET".equals(getRequestMethod()) && !getDoOutput());
                    require(!getInstanceFollowRedirects() && !getUseCaches());
                    require("no-store".equals(getRequestProperty("Cache-Control")));
                    if (at == 1) ++writes;
                    if (response[at] < 0) throw new SocketTimeoutException();
                    return response[at];
                }
                @Override public InputStream getInputStream() {
                    require(response[at] == 200);
                    return new ByteArrayInputStream(body[at].getBytes(UTF_8));
                }
            };
        }

        void expect(String request, String error, int requests) {
            X8Client.Result result = client.stepVolume(request, () -> sent != staleAt);
            require(result.ok == (error == null));
            require(result.json.equals(error == null ? X8Protocol.sanitize("state", body[2]) : Json.encode(error)));
            require(sent == requests && closed == opened && writes == (requests >= 2 ? 1 : 0));
            require(!client.stepVolume(REQUEST, () -> true).ok);
            require(!client.enablePeq(REQUEST, () -> true).ok && sent == requests);
            ++scenarios;
        }
    }

    public static void main(String[] args) {
        for (String op : new String[]{null, "ack", "volume", "stepVolume", WRITE + "150", "state&volume=5"}) {
            Device d = new Device();
            require(!new X8Client(HOST, op, d).read().ok && d.opened == 0);
            ++scenarios;
        }
        Device badHost = new Device();
        require(!new X8Client("example.invalid", null, badHost).stepVolume(REQUEST, () -> true).ok
                && badHost.opened == 0);
        ++scenarios;
        // Numeric boundaries and every valid native one-step destination.
        for (int start = 0; start <= 200; start++) {
            for (int dir : new int[]{-1, 1}) {
                Device d = new Device();
                d.next = start + dir;
                d.body[0] = BEFORE.replace(":75", ":" + start);
                d.body[2] = AFTER.replace(":76", ":" + d.next);
                boolean bounds = d.next < 0 || d.next > 200;
                d.expect(REQUEST.replace(":75", ":" + start).replace("direction\":1", "direction\":" + dir),
                        bounds ? "invalid_data" : null, bounds ? 1 : 3);
            }
        }
        for (String bad : new String[]{null, "", "true", "[]", "{}", new String(new char[513]),
                REQUEST.replace(ROUTE, ROUTE + ROUTE), REQUEST.replace("31", "-1"),
                REQUEST.replace("31", "4294967296"), REQUEST.replace("input\":4", "input\":6"),
                REQUEST.replace("output\":0", "output\":4"), REQUEST.replace("75", "201"),
                REQUEST.replace("75", "75.0"), REQUEST.replace("75", "\"75&input=3\""),
                REQUEST.replace("direction\":1", "direction\":0"), REQUEST.replace("direction\":1", "direction\":2"),
                REQUEST.replace("direction\":1", "direction\":1.0"), REQUEST.replace("direction\":1", "direction\":true"),
                REQUEST.replace("direction\":1", "direction\":\"-1\""), REQUEST.replace(ROUTE, ROUTE + "\"target\":200,"),
                REQUEST.replace("199", "true"), REQUEST.replace("199", "4294967296"),
                REQUEST.replace("Gain\":2", "Gain\":4"), REQUEST.replace("Direct\":0", "Direct\":null")}) {
            new Device().expect(bad, "invalid_data", 0);
        }
        for (int direct : new int[]{1, 2}) {
            String mode = "Direct\":" + direct;
            String fixed = REQUEST.replace("Direct\":0", mode);
            for (int output : new int[]{0, 1, 3})
                new Device().expect(fixed.replace("output\":0", "output\":" + output), "invalid_data", 0);
            Device d = new Device();
            d.body[0] = BEFORE.replace("Direct\":0", mode).replace("output\":0", "output\":2");
            d.body[2] = AFTER.replace("Direct\":0", mode).replace("output\":0", "output\":2");
            d.expect(fixed.replace("output\":0", "output\":2"), null, 3);
        }
        // All documented hardware step preferences use the same verified index delta.
        for (int step = 0; step < 4; ++step) {
            Device d = new Device();
            String key = "\"soundStep\":3", changed = "\"soundStep\":" + step;
            d.body[0] = BEFORE.replace(key, changed);
            d.body[2] = AFTER.replace(key, changed);
            d.expect(REQUEST.replace(key, changed), null, 3);
        }
        for (String invalid : new String[]{"-1", "4", "1.0", "false", "\"1\"", "null"}) {
            String key = "\"soundStep\":3", changed = "\"soundStep\":" + invalid;
            new Device().expect(REQUEST.replace(key, changed), "invalid_data", 0);
            Device before = new Device();
            before.body[0] = BEFORE.replace(key, changed);
            before.expect(REQUEST, "invalid_data", 1);
            Device after = new Device();
            after.body[2] = AFTER.replace(key, changed);
            after.expect(REQUEST, "unconfirmed", 3);
        }
        for (int mask = 0; mask < (1 << OPTIONAL.length); mask++) {
            Device d = new Device();
            String request = REQUEST;
            for (int j = 0; j < OPTIONAL.length; ++j) if ((mask & (1 << j)) != 0) {
                request = request.replace(OPTIONAL[j], "");
                d.body[0] = d.body[0].replace(OPTIONAL[j], "");
                d.body[2] = d.body[2].replace(OPTIONAL[j].replace("199", "200"), "");
            }
            d.expect(request, null, 3);
        }
        for (String optional : OPTIONAL) {
            new Device().expect(REQUEST.replace(optional, ""), "changed", 1);
            Device d = new Device();
            d.body[0] = BEFORE.replace(optional, "");
            d.expect(REQUEST, "changed", 1);
            d = new Device();
            d.body[0] = BEFORE.replace(optional, optional.substring(0, optional.indexOf(':') + 1) + "null,");
            d.expect(REQUEST.replace(optional, ""), "invalid_data", 1);
        }
        for (String missing : new String[]{"\"input\":4,", "\"output\":0,", "\"version\":31,", "\"volume\":75,"})
            new Device().expect(REQUEST.replace(missing, ""), "invalid_data", 0);
        for (String field : new String[]{"version\":31", "input\":4", "output\":0",
                "dacGain\":2", "dacVolumeDirect\":0", "soundStep\":3"}) {
            for (int at : new int[]{0, 2}) {
                Device d = new Device();
                d.body[at] = d.body[at].replace(field, field.substring(0, field.indexOf(':') + 1) + "1");
                d.expect(REQUEST, "changed", at + 1);
            }
        }
        for (String value : new String[]{BEFORE.replace("199", "198"), BEFORE.replace(":75", ":76"),
                BEFORE.replace(",\"volume\":75", ""), BEFORE.replace("\"input\":4,", "")}) {
            Device d = new Device();
            d.body[0] = value;
            d.expect(REQUEST, "changed", 1);
        }
        for (String value : new String[]{BEFORE, AFTER.replace("76", "74"), AFTER.replace(",\"volume\":76", ""),
                AFTER.replace("76", "null"), "{}", "[]", "Settings updated", "<html></html>"}) {
            Device d = new Device();
            d.body[2] = value;
            d.expect(REQUEST, value.equals("{}") ? "wrong_device" : "unconfirmed", 3);
        }
        for (int at : new int[]{0, 2}) {
            Device d = new Device();
            d.body[at] = d.body[at].replace("Luxsin-X8", "other");
            d.expect(REQUEST, "wrong_device", at + 1);
        }
        for (int status : new int[]{302, 403, 500, -1}) {
            Device first = new Device();
            first.response[0] = status;
            first.expect(REQUEST, status < 0 ? "timeout" : "http", 1);
            Device lost = new Device();
            lost.response[1] = status;
            lost.expect(REQUEST, null, 3);
            Device failed = new Device();
            failed.response[1] = status;
            failed.body[2] = BEFORE;
            failed.expect(REQUEST, "unconfirmed", 3);
            Device noReadback = new Device();
            noReadback.response[2] = status;
            noReadback.expect(REQUEST, "unconfirmed", 3);
        }
        Device garbled = new Device();
        garbled.body[1] = "<html>Settings updated</html>";
        garbled.expect(REQUEST, null, 3);
        for (int at = 0; at < 3; at++) {
            Device d = new Device();
            d.cancelAt = at;
            d.expect(REQUEST, "paused", at);
        }
        for (int at = 0; at <= 3; at++) {
            Device d = new Device();
            d.staleAt = at;
            d.expect(REQUEST, "paused", at);
        }
        System.out.println("PASS " + scenarios + " volume step scenarios. Zero live requests.");
    }
}
