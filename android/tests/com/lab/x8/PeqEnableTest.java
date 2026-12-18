package com.lab.x8;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Exercise the complete enable job on fake connections. No device or network. */
public final class PeqEnableTest {
    private static final String HOST = "192.168.1.42";
    private static final String META = "\"version\":31,\"output\":1,";
    private static final String COUNT = "\"msgCount\":199,";
    private static final String OFF = "\"peqEnable\":0,";
    private static final String SLOT = "\"peqSelect\":1,";
    private static final String NAME = "\"name\":\"LYD 5 &volume=200\"";
    private static final String EXPECT = "{" + META + COUNT + SLOT + NAME + "}";
    private static final String STATE = "{" + META + COUNT + SLOT + OFF + "\"device\":\"Luxsin-X8\"}";
    private static final String BANK = "{" + COUNT + SLOT + OFF + "\"peq\":[{\"name\":\"A\",\"filters\":[]},{"
            + NAME + ",\"filters\":\"[]\"}]}";
    private static final String[] PATHS = {"/dev/info.cgi?action=syncData", "/dev/info.cgi?action=syncPeq",
            "/dev/info.cgi?action=syncData", "/dev/info.cgi?action=setting&peqEnable=1"};
    private static int scenarios;
    private static void check(boolean passed) {
        if (!passed) throw new AssertionError("PEQ scenario " + (scenarios + 1));
    }

    static final class Device implements X8Client.Connections {
        final String[] body = {STATE, BANK, STATE, "Settings updated\r\n"};
        int status = 200, sent, opened, closed, cancelAt = -1, staleAt = -1;
        final X8Client client = new X8Client(HOST, null, this);
        @Override public HttpURLConnection open(URL url) {
            int i = opened++;
            check(i < PATHS.length && url.toString().equals("http://" + HOST + ":80" + PATHS[i]));
            if (i == cancelAt) client.cancel();
            return new HttpURLConnection(url) {
                @Override public void connect() { throw new AssertionError("Network disabled"); }
                @Override public boolean usingProxy() { return false; }
                @Override public void disconnect() { closed++; }
                @Override public int getResponseCode() throws SocketTimeoutException {
                    check(i == sent++ && "GET".equals(getRequestMethod()) && !getDoOutput());
                    check(!getInstanceFollowRedirects() && !getUseCaches());
                    check("close".equals(getRequestProperty("Connection")));
                    if (i < 3) return 200;
                    if (status < 0) throw new SocketTimeoutException();
                    return status;
                }
                @Override public InputStream getInputStream() {
                    check(i < 3 || status == 200);
                    return new ByteArrayInputStream(body[i].getBytes(UTF_8));
                }
            };
        }
        void test(String expected, String error, int requests) {
            X8Client.Result result = client.enablePeq(expected, () -> sent != staleAt);
            check(result.ok == (error == null) && result.json.equals(error == null ? "true" : Json.encode(error)));
            check(sent == requests && closed == opened);
            // Reusing even a timed-out job must never resubmit a command.
            check(!client.enablePeq(EXPECT, () -> true).ok && sent == requests);
            ++scenarios;
        }
    }

    public static void main(String[] args) {
        new Device().test(EXPECT, null, 4);
        for (String kind : new String[]{null, "ack", "enablePeq", "setting", PATHS[3], "peq&peqEnable=1"}) {
            Device d = new Device();
            check(!new X8Client(HOST, kind, d).read().ok && d.opened == 0);
            ++scenarios;
        }
        Device invalid = new Device();
        check(!new X8Client("example.invalid", null, invalid).enablePeq(EXPECT, () -> true).ok
                && invalid.opened == 0);
        ++scenarios;
        for (String bad : new String[]{null, "", "[]", "{}", EXPECT.replace("31,", "-1,"),
                EXPECT.replace(SLOT, ""), EXPECT.replace(SLOT, "\"peqSelect\":512,"),
                EXPECT.replace(COUNT, "\"msgCount\":true,"), EXPECT.replace(NAME, "\"url\":\"/\""),
                EXPECT.replace(NAME, NAME + ",\"volume\":200"), EXPECT.replace(META, META + META)})
            new Device().test(bad, "invalid_data", 0);
        new Device().test(EXPECT.replace(COUNT, "\"msgCount\":198,"), "changed", 3);
        new Device().test(EXPECT.replace("LYD", "T5"), "changed", 2);
        new Device().test(EXPECT.replace("output\":1", "output\":0"), "changed", 1);
        new Device().test(EXPECT.replace("31,", "34,"), "changed", 1);
        new Device().test(EXPECT.replace("Select\":1", "Select\":2"), "changed", 2);
        for (String altered : new String[]{STATE.replace("output\":1", "output\":2"),
                STATE.replace("31,", "34,"), STATE.replace("199", "200"), STATE.replace(SLOT, ""),
                STATE.replace("Select\":1", "Select\":0"), STATE.replace("Enable\":0", "Enable\":1")}) {
            Device d = new Device();
            d.body[2] = altered;
            d.test(EXPECT, "changed", 3);
        }
        for (String altered : new String[]{BANK.replace("199", "200"), BANK.replace("Select\":1", "Select\":0"),
                BANK.replace("Enable\":0", "Enable\":1")}) {
            Device d = new Device();
            d.body[1] = altered;
            d.test(EXPECT, "changed", 3);
        }
        for (int i = 0; i < 3; i++) {
            for (String key : new String[]{SLOT, OFF, COUNT}) {
                Device d = new Device();
                d.body[i] = d.body[i].replace(key, key.substring(0, key.indexOf(':')+1) + "null,");
                d.test(EXPECT, "invalid_data", i+1);
            }
            Device malformed = new Device();
            malformed.body[i] = malformed.body[i].replace("Enable\":0", "Enable\":2");
            malformed.test(EXPECT, "invalid_data", i+1);
        }
        Device wrong = new Device();
        wrong.body[0] = STATE.replace("Luxsin-X8", "Other");
        wrong.test(EXPECT, "wrong_device", 1);
        Device unreadable = new Device();
        unreadable.body[1] = BANK.replace("\"[]\"", "\"[}\"");
        unreadable.test(EXPECT, "changed", 2);
        Device alreadyOn = new Device();
        for (int i = 0; i < 3; i++) alreadyOn.body[i] = alreadyOn.body[i].replace("Enable\":0", "Enable\":1");
        alreadyOn.test(EXPECT, null, 3);
        for (String optional : new String[]{SLOT, OFF, COUNT}) {
            for (int omit = 1; omit <= 3; omit++) {
                Device d = new Device();
                if ((omit & 1) != 0) d.body[0] = d.body[2] = STATE.replace(optional, "");
                if ((omit & 2) != 0) d.body[1] = BANK.replace(optional, "");
                boolean incomplete = omit == 3 && !optional.equals(COUNT);
                d.test(optional.equals(COUNT) ? EXPECT.replace(COUNT, "") : EXPECT,
                        incomplete ? "changed" : null, incomplete ? 3 : 4);
            }
        }
        for (int i = 0; i < 4; i++) {
            Device d = new Device();
            d.cancelAt = i;
            d.test(EXPECT, "paused", i);
        }
        for (int i = 0; i < 4; i++) {
            Device stale = new Device();
            stale.staleAt = i;
            stale.test(EXPECT, "paused", i);
        }
        for (int status : new int[]{302, 401, 503, -1}) {
            Device d = new Device();
            d.status = status;
            d.test(EXPECT, status < 0 ? "timeout" : "http", 4);
        }
        Device fakeAck = new Device();
        fakeAck.body[3] = "<html>Settings updated</html>";
        fakeAck.test(EXPECT, "invalid_data", 4);
        Device large = new Device();
        large.body[3] = new String(new char[4097]);
        large.test(EXPECT, "too_large", 4);
        System.out.println("PASS " + scenarios + " PEQ enable scenarios. Zero live requests.");
    }
}
