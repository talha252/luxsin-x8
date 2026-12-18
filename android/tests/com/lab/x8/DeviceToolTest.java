package com.lab.x8;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.util.Arrays;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Single-use device diagnostics with an in-memory connection. No DNS or socket access. */
public final class DeviceToolTest {
    private static final String HOST = "192.168.1.42";
    private static final String MAC = "02:01:02:03:04:05";
    private static final String STATE = "{\"device\":\"Luxsin-X8\",\"version\":31,\"msgCount\":194,"
            + "\"mac\":\"" + MAC + "\",\"bt_title\":\"private\"}";
    private static final String ID = "{\"task\":\"identity\",\"version\":31}";
    private static final String INCREMENT = "{\"task\":\"increment\",\"version\":31,\"counter\":194,\"confirmed\":true}";
    private static final String INFO = "/dev/info.cgi?action=getId";
    private static final String ADD = "/msgAdd";
    private static final String FILE = "/public/X8%20profile.gz";
    private static final String GET = file("X8 profile.gz");
    private static final int LIMIT = 8 * 1024 * 1024;
    private static int scenarios;

    private static String file(String name) {
        return "{\"task\":\"public\",\"version\":31,\"filename\":" + Json.encode(name) + "}";
    }

    private static void require(boolean value) {
        if (!value) throw new AssertionError("Device tool case " + (scenarios + 1));
    }

    private static final class Device implements X8Client.Connections {
        final X8Client client = new X8Client(HOST, "deviceTool", this).pin(X8Identity.digest(MAC));
        final String action;
        String state = STATE, counter = "195", encoding;
        byte[] body;
        long length = -1;
        int opened, sent, closed, expireAt = -1;
        int[] status = {200, 200, 200};

        Device(String action) {
            this.action = action;
            if (INFO.equals(action)) body = "{\"mac\":\"020102030405\",\"note\":\"private\"}".getBytes(UTF_8);
            else if (ADD.equals(action)) body = new byte[0];
            else body = new byte[]{0x1f, (byte) 0x8b, 0, -1, 2};
        }

        @Override public HttpURLConnection open(URL url) {
            int i = opened++;
            String path = i == 0 ? "/dev/info.cgi?action=syncData" : i == 1 ? action : "/msgCount";
            require(i < 2 || (i == 2 && ADD.equals(action)));
            require(url.toString().equals("http://" + HOST + ":80" + path));
            boolean file = path.startsWith("/public/");
            return new HttpURLConnection(url) {
                @Override public void connect() { throw new AssertionError("Network disabled"); }
                @Override public void disconnect() { ++closed; }
                @Override public boolean usingProxy() { return false; }
                @Override public int getResponseCode() throws SocketTimeoutException {
                    require(sent++ == i && "GET".equals(getRequestMethod()) && !getDoOutput());
                    require(!getInstanceFollowRedirects() && !getUseCaches());
                    require("no-store".equals(getRequestProperty("Cache-Control")));
                    require((file ? "identity" : "gzip").equals(getRequestProperty("Accept-Encoding")));
                    if (status[i] < 0) throw new SocketTimeoutException();
                    return status[i];
                }
                @Override public long getContentLengthLong() { return i == 1 ? length : -1; }
                @Override public String getContentEncoding() { return i == 1 ? encoding : null; }
                @Override public InputStream getInputStream() {
                    return new ByteArrayInputStream(i == 1 ? body : (i == 0 ? state : counter).getBytes(UTF_8));
                }
            };
        }

        void fail(String json, String error, int requests) { check(json, false, Json.encode(error), requests); }
        void pass(String json, String result, int requests) { check(json, true, result, requests); }
        void check(String json, boolean ok, String expected, int requests) {
            X8Client.Result result = client.deviceTool(json, () -> sent != expireAt);
            if (result.ok != ok || !expected.equals(result.json) || requests != sent)
                throw new AssertionError("Case " + (scenarios + 1) + " expected " + expected + " after "
                        + requests + " requests, received " + result.json + " after " + sent);
            require(!result.json.contains(MAC) && !result.json.contains("private"));
            if (ok && action.startsWith("/public/")) {
                require(action.equals("/public/" + client.fileName().replace(" ", "%20")));
                require(Arrays.equals(body, client.takeFile()));
            }
            require(client.takeFile() == null);
            // No result (including timeout) can be retried against the same job.
            require("\"busy\"".equals(client.deviceTool(INCREMENT, () -> true).json));
            require(!client.changeControl("{}", () -> true).ok && opened == closed && sent == requests);
            ++scenarios;
        }
    }

    private static void identity() {
        new Device(INFO).pass(ID, "true", 2);
        for (boolean paired : new boolean[]{true, false}) {
            Device d = new Device(INFO);
            if (!paired) d.client.pin("");
            d.body = "{\"mac\":\"02:44:44:44:44:44\"}".getBytes(UTF_8);
            d.fail(ID, "wrong_device", 2);
        }
        Device absent = new Device(INFO);
        absent.client.pin("");
        absent.state = STATE.replace(MAC, "");
        absent.fail(ID, "unsupported", 2);
        for (String value : new String[]{"[]", "{}", "{\"mac\":0}", "{\"mac\":\"00:00:00:00:00:00\"}",
                "{\"mac\":\"not a MAC\"}", "invalid", "{\"mac\":true,\"mac\":false}"}) {
            Device d = new Device(INFO);
            d.body = value.getBytes(UTF_8);
            d.fail(ID, "invalid_data", 2);
        }
        Device oversized = new Device(INFO);
        oversized.body = new byte[4097];
        oversized.fail(ID, "too_large", 2);
    }

    private static void increment() {
        new Device(ADD).pass(INCREMENT, "{\"before\":194,\"after\":195}", 3);
        // An unchanged counter can be reported but does not prove a change.
        Device same = new Device(ADD);
        same.counter = "194";
        same.body = "OK".getBytes(UTF_8);
        same.pass(INCREMENT, "{\"before\":194,\"after\":194}", 3);
        Device wrap = new Device(ADD);
        wrap.state = STATE.replace("194", "4294967295");
        wrap.counter = "0";
        wrap.pass(INCREMENT.replace("194", "4294967295"), "{\"before\":4294967295,\"after\":0}", 3);
        new Device(ADD).fail(INCREMENT.replace("194", "193"), "changed", 1);
        for (String bad : new String[]{"false", "1", "\"true\"", "null"})
            new Device(ADD).fail(INCREMENT.replace("true", bad), "unsupported", 0);
        new Device(ADD).fail(INCREMENT.replace("194", "194.0"), "unsupported", 0);
        new Device(ADD).fail(INCREMENT.replace(",\"confirmed\":true", ""), "unsupported", 0);
        new Device(ADD).fail(INCREMENT.replace("}", ",\"other\":1}"), "unsupported", 0);
        for (int status : new int[]{-1, 302, 503}) {
            for (int n : new int[]{1, 2}) {
                Device d = new Device(ADD);
                d.status[n] = status;
                d.fail(INCREMENT, "unconfirmed", n + 1);
            }
        }
        Device badReply = new Device(ADD);
        badReply.counter = "null";
        badReply.fail(INCREMENT, "unconfirmed", 3);
        Device huge = new Device(ADD);
        huge.body = new byte[4097];
        huge.fail(INCREMENT, "unconfirmed", 2);
    }

    private static void files() {
        // A .gz file is a binary artifact. The HTTP layer cannot reinterpret its magic bytes.
        Device exact = new Device(FILE);
        exact.length = exact.body.length;
        exact.encoding = "IDENTITY";
        exact.pass(GET, "5", 2);
        new Device(FILE).pass(GET, "5", 2);
        Device empty = new Device(FILE);
        empty.body = new byte[0];
        empty.length = 0;
        empty.pass(GET, "0", 2);
        for (String encoding : new String[]{"gzip", "deflate", "br", "identity, gzip"}) {
            Device d = new Device(FILE);
            d.encoding = encoding;
            d.fail(GET, "invalid_data", 2);
        }
        for (int n : new int[]{0, 4, 6}) {
            Device d = new Device(FILE);
            d.length = n;
            d.fail(GET, "invalid_data", 2);
        }
        Device boundary = new Device(FILE);
        boundary.body = new byte[LIMIT];
        boundary.body[LIMIT-1] = -1;
        boundary.length = LIMIT;
        boundary.pass(GET, Integer.toString(LIMIT), 2);
        Device declared = new Device(FILE);
        declared.length = LIMIT + 1;
        declared.fail(GET, "too_large", 2);
        Device streamed = new Device(FILE);
        streamed.body = new byte[LIMIT + 1];
        streamed.fail(GET, "too_large", 2);
        String longest = new String(new char[96]).replace('\0', 'x');
        for (String name : new String[]{"A", "foo.bar.dat", "1a-_b", longest})
            new Device("/public/" + name).pass(file(name), "5", 2);
        for (String name : new String[]{"", " ", ".", "..", "../a", "a..b", ".file", "/etc", "a/b", "x\\y",
                "a#b", "abc?key=1", "a&x", "x%20y", "a:", "ä", "foo\nbar", "a\0b", "foo ", "foo.", longest + "x"})
            new Device(FILE).fail(file(name), "invalid_data", 0);
        for (int status : new int[]{206, 301, 302, 404, 503}) {
            Device d = new Device(FILE);
            d.status[1] = status;
            d.fail(GET, "http", 2);
        }
    }

    public static void main(String[] args) {
        for (String key : new String[]{"identity", "notification", "public", "increment", "msgAdd", "getId"})
            require(X8Client.endpoint(key) == null);
        for (String bad : new String[]{null, "", "{}", "[]", "null", "{\"version\":false}", new String(new char[513])})
            new Device(INFO).fail(bad, "invalid_data", 0);
        new Device(INFO).fail(ID.replace("identity", "/msgAdd"), "unsupported", 0);
        for (String path : new String[]{INFO, ADD, FILE}) {
            String json = INFO.equals(path) ? ID : ADD.equals(path) ? INCREMENT : GET;
            new Device(path).fail(json.replace("\"version\":31", "\"version\":30"), "changed", 1);
            Device replaced = new Device(path);
            replaced.state = STATE.replace(MAC, "02:44:44:44:44:44");
            replaced.fail(json, "wrong_device", 1);
            Device cancelled = new Device(path);
            cancelled.client.cancel();
            cancelled.fail(json, "paused", 0);
            for (int n = 0; n <= 2; n++) {
                Device d = new Device(path);
                d.expireAt = n;
                d.fail(json, "paused", n);
            }
        }
        identity();
        increment();
        files();
        System.out.println("PASS " + scenarios + " simulated device tool requests. No network access.");
    }
}
