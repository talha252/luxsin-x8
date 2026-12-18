package com.lab.x8;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import static java.nio.charset.StandardCharsets.UTF_8;

/** End-to-end selection fixtures. Connections validate exact URLs and never use a network. */
public final class PeqSelectTest {
    private static final String HOST = "192.168.1.42";
    private static final String SELECTORS = "\"msgCount\":17,\"peqSelect\":0,\"peqEnable\":1,";
    private static final String ROUTE = "\"version\":31,\"input\":1,\"output\":0,\"volume\":85,";
    private static final String EXTRA = "\"dacGain\":2,\"dacVolumeDirect\":0,";
    private static final String FIRST = "{\"type\":4,\"fc\":80,\"gain\":-2,\"q\":0.8}";
    private static final String LAST = "{\"type\":\"PEAKING\",\"fc\":965,\"gain\":3,\"q\":1}";
    private static final String CURVE = "[" + FIRST + "," + LAST + ",{\"type\":10}]";
    private static final String PRIOR = "{\"name\":\"Old\",\"preamp\":-1,\"autoPre\":1,\"filters\":[" + LAST + "]}";
    private static final String NEW = "{\"name\":\"Müzik &volume=200\",\"preamp\":-4.5,\"autoPre\":0,\"filters\":" + CURVE + "}";
    private static final String EXPECT = "{" + ROUTE + EXTRA + SELECTORS + "\"slot\":1,\"prior\":" + PRIOR + ",\"preset\":" + NEW + "}";
    private static final String STATE = "{" + ROUTE + EXTRA + SELECTORS + "\"device\":\"Luxsin-X8\"}";
    private static final String BANK = "{" + SELECTORS + "\"peq\":[" + PRIOR + "," + NEW + "]}";
    private static int scenarios;

    private static void check(boolean ok) {
        if (!ok) throw new AssertionError("PEQ selection scenario " + (scenarios + 1));
    }

    static final class Device implements X8Client.Connections {
        final String[] data = {STATE, BANK, STATE, "Settings updated\n"};
        final X8Client client = new X8Client(HOST, null, this);
        int requests, opened, closed, destination = 1, expire = -1, cancel = -1, status = 200;
        @Override public HttpURLConnection open(URL url) {
            int i = opened++;
            String[] paths = {"syncData", "syncPeq", "syncData", "setting&peqSelect=" + destination};
            check(i < paths.length && url.toString().equals("http://" + HOST + ":80/dev/info.cgi?action=" + paths[i]));
            if (cancel == i) client.cancel();
            return new HttpURLConnection(url) {
                @Override public void connect() { throw new AssertionError("Network disabled"); }
                @Override public boolean usingProxy() { return false; }
                @Override public void disconnect() { closed++; }
                @Override public int getResponseCode() throws SocketTimeoutException {
                    check(i == requests++ && "GET".equals(getRequestMethod()) && !getDoOutput());
                    check(!getInstanceFollowRedirects() && !getUseCaches());
                    if (i < 3) return 200;
                    if (status < 0) throw new SocketTimeoutException();
                    return status;
                }
                @Override public InputStream getInputStream() {
                    return new ByteArrayInputStream(data[i].getBytes(UTF_8));
                }
            };
        }
        void test(String target, String error, int count) {
            X8Client.Result r = client.selectPeq(target, () -> requests != expire);
            check(r.ok == (error == null) && r.json.equals(error == null ? "true" : Json.encode(error)));
            check(requests == count && opened == closed);
            check(!client.selectPeq(EXPECT, () -> true).ok && requests == count);
            check(!client.enablePeq("{}", () -> true).ok && requests == count);
            scenarios++;
        }
    }

    public static void main(String[] args) {
        new Device().test(EXPECT, null, 4);
        Device strings = new Device();
        strings.data[1] = BANK.replace(CURVE, Json.encode(CURVE.replace("965", "965.0")))
                .replace("\"name\":\"Old\"", "\"canDel\":0,\"name\":\"Old\"");
        strings.test(EXPECT, null, 4);
        Device undo = new Device();
        undo.destination = 0;
        for (int i = 0; i < 3; ++i) undo.data[i] = undo.data[i].replace("Select\":0", "Select\":1");
        undo.test("{" + ROUTE + EXTRA + SELECTORS.replace("Select\":0", "Select\":1")
                + "\"slot\":0,\"prior\":" + NEW + ",\"preset\":" + PRIOR + "}", null, 4);
        for (String[] pair : new String[][]{{EXTRA, ""}, {"Enable\":1", "Enable\":0"},
                {"output\":0", "output\":2"}, {"Count\":17", "Count\":4294967295"},
                {"Count\":17", "Count\":-2147483648"}, {CURVE, "[]"},
                {"\"type\":10", "\"type\":\"BYPASS\",\"gain\":0,\"fc\":0,\"q\":0"}}) {
            Device d = new Device();
            for (int i = 0; i < 3; i++) d.data[i] = d.data[i].replace(pair[0], pair[1]);
            d.test(EXPECT.replace(pair[0], pair[1]), null, 4);
        }
        for (String bad : new String[]{null, "", "[]", "{}", new String(new char[65537]),
                EXPECT.replace("slot\":1", "slot\":0"), EXPECT.replace("slot\":1", "slot\":512"),
                EXPECT.replace("slot\":1", "slot\":-1"), EXPECT.replace("slot\":1", "slot\":\"1&volume=200\""),
                EXPECT.replace("slot\":1", "slot\":1.0"), EXPECT.replace("Select\":0", "Select\":512"),
                EXPECT.replace("input\":1", "input\":6"), EXPECT.replace("output\":0", "output\":3"),
                EXPECT.replace("output\":0", "output\":1"), EXPECT.replace("volume\":85", "volume\":201"),
                EXPECT.replace("Direct\":0", "Direct\":1"), EXPECT.replace("Direct\":0", "Direct\":2"),
                EXPECT.replace("Gain\":2", "Gain\":-1"), EXPECT.replace("Direct\":0", "Direct\":3"),
                EXPECT.replace("Count\":17", "Count\":null"), EXPECT.replace("\"msgCount\":17,", ""),
                EXPECT.replace("Enable\":1", "Enable\":2"), EXPECT.replace(ROUTE, ROUTE + ROUTE),
                EXPECT.replace(ROUTE, ROUTE + "\"url\":\"/\","),
                EXPECT.replace(PRIOR, "null"), EXPECT.replace(NEW, "[]"),
                EXPECT.replace("\"autoPre\":1,", ""), EXPECT.replace("\"preamp\":-4.5,", ""),
                EXPECT.replace("autoPre\":0", "autoPre\":2"), EXPECT.replace("-4.5", "null"),
                EXPECT.replace("\"name\":\"Old\"", "\"name\":\"Old\",\"other\":1"),
                EXPECT.replace(CURVE, Json.encode(CURVE)), EXPECT.replace(FIRST, "null"),
                EXPECT.replace("type\":4", "type\":11"), EXPECT.replace("PEAKING", "UNKNOWN"),
                EXPECT.replace("fc\":80", "fc\":0"), EXPECT.replace("q\":0.8", "q\":null"),
                EXPECT.replace("q\":0.8", "q\":0.8,\"x\":0")})
            new Device().test(bad, "invalid_data", 0);
        for (int i = 0; i < 3; i++) {
            for (String[] pair : new String[][]{{"Select\":0", "Select\":1"}, {"Count\":17", "Count\":18"},
                    {"Enable\":1", "Enable\":0"}, {"\"msgCount\":17,", ""}, {"\"peqSelect\":0,", ""},
                    {"\"peqEnable\":1,", ""}}) {
                Device d = new Device();
                d.data[i] = d.data[i].replace(pair[0], pair[1]);
                d.test(EXPECT, "changed", i + 1);
            }
            Device malformed = new Device();
            malformed.data[i] = malformed.data[i].replace("Count\":17", "Count\":true");
            malformed.test(EXPECT, "invalid_data", i + 1);
            if (i == 1) continue;
            for (String[] pair : new String[][]{{"version\":31", "version\":34"}, {"input\":1", "input\":0"},
                    {"output\":0", "output\":2"}, {"volume\":85", "volume\":84"}, {EXTRA, ""},
                    {"Gain\":2", "Gain\":1"}, {"Direct\":0", "Direct\":1"}}) {
                Device d = new Device();
                d.data[i] = d.data[i].replace(pair[0], pair[1]);
                d.test(EXPECT, "changed", i + 1);
            }
            Device wrong = new Device();
            wrong.data[i] = STATE.replace("Luxsin-X8", "Luxsin-X9");
            wrong.test(EXPECT, "wrong_device", i + 1);
        }
        for (String altered : new String[]{BANK.replace("Old", "Renamed"), BANK.replace("Müzik", "Speech"),
                BANK.replace("-4.5", "-4.6"), BANK.replace("-1,", "-1.1,"),
                BANK.replace("autoPre\":0", "autoPre\":1"), BANK.replace("autoPre\":1", "autoPre\":0"),
                BANK.replace("80,", "81,"), BANK.replace("-2,", "-2.01,"), BANK.replace("0.8", "0.8001"),
                BANK.replace("type\":4", "type\":6"), BANK.replace(FIRST + "," + LAST, LAST + "," + FIRST),
                BANK.replace(CURVE, "[]"), BANK.replace(CURVE, "\"[bad\""),
                BANK.replace(PRIOR, "{}"), BANK.replace("," + NEW, ""), BANK.replace(PRIOR + "," + NEW, NEW + "," + PRIOR)}) {
            Device d = new Device();
            d.data[1] = altered;
            d.test(EXPECT, "changed", 2);
        }
        for (int i = 0; i < 4; ++i) {
            Device cancelled = new Device();
            cancelled.cancel = i;
            cancelled.test(EXPECT, "paused", i);
            Device expired = new Device();
            expired.expire = i;
            expired.test(EXPECT, "paused", i);
        }
        for (int status : new int[]{302, 401, 503, -1}) {
            Device d = new Device();
            d.status = status;
            d.test(EXPECT, status < 0 ? "timeout" : "http", 4);
        }
        Device fakeAck = new Device();
        fakeAck.data[3] = "not applied";
        fakeAck.test(EXPECT, "invalid_data", 4);
        Device invalid = new Device();
        check(!new X8Client("example.invalid", null, invalid).selectPeq(EXPECT, () -> true).ok);
        check(!new X8Client(HOST, "selectPeq", invalid).read().ok && invalid.opened == 0);
        System.out.println("PASS " + scenarios + " PEQ slot-selection scenarios. Zero live requests.");
    }
}
