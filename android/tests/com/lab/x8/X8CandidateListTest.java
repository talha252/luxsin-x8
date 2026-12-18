package com.lab.x8;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.List;
import java.util.Map;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Advertisements, state responses and identifiers in this test are synthetic. */
public final class X8CandidateListTest {
    private static final String DEVICE = "02:34:56:78:9A:BC";
    private static final String PIN = X8Identity.digest(DEVICE);
    private static final String X8 = "{\"device\":\"Luxsin-X8\",\"version\":31}";
    private static final String MATCH = "{\"device\":\"Luxsin-X8\",\"version\":31,"
            + "\"mac\":\"02-34-56-78-9a-bc\",\"name\":\"unrelated private label\"}";
    private static int checks;

    private static void check(boolean value) {
        if (!value) throw new AssertionError("Finder test " + (checks + 1));
        ++checks;
    }

    private static void read(X8CandidateList list, String ip, String body) {
        X8Client client = new X8Client(ip, "state", (URL url) -> {
            check(url.toString().equals("http://" + ip + ":80/dev/info.cgi?action=syncData"));
            return new HttpURLConnection(url) {
                @Override public void connect() { throw new AssertionError("Unexpected request"); }
                @Override public boolean usingProxy() { return false; }
                @Override public void disconnect() {}
                @Override public int getResponseCode() {
                    check("GET".equals(getRequestMethod()) && !getDoOutput());
                    return 200;
                }
                @Override public long getContentLengthLong() { return body.getBytes(UTF_8).length; }
                @Override public InputStream getInputStream() {
                    return new ByteArrayInputStream(body.getBytes(UTF_8));
                }
            };
        });
        X8Client.Result response = client.read();
        list.checked(ip, response.ok, client.identity());
    }

    private static void result(String json, int index, String ip, boolean same) {
        Map<?,?> row = (Map<?,?>) ((List<?>) Json.parse(json)).get(index);
        check(row.size() == 2 && ip.equals(row.get("ip")) && Boolean.valueOf(same).equals(row.get("same")));
    }

    public static void main(String[] args) {
        X8CandidateList list = new X8CandidateList(PIN);
        check(!PIN.isEmpty());
        check("[]".equals(list.json()));
        for (String ip : new String[]{null, "", "host", "127.0.0.1", "8.8.8.8", "192.168.1.255",
                "224.0.0.251", "192.168.1.7:80", "192.168.1.7/","192.168.1.7\"","10.2.3.04"}) {
            check(!list.admit(ip));
        }
        list.checked("192.168.1.88", true, PIN);
        check("[]".equals(list.json()));
        for (int n = 1; n <= 6; n++) {
            String ip = "192.168.1." + n;
            check(list.admit(ip));
            check(!list.admit(ip));
        }
        check(!list.admit("192.168.1.7"));
        check("[]".equals(list.json()));
        read(list, "192.168.1.5", MATCH.replace("9a-bc", "9a-bd"));
        read(list, "192.168.1.2", MATCH.replace("Luxsin-X8", "Luxsin-X9"));
        read(list, "192.168.1.3", X8.replace("31", "null"));
        list.checked("192.168.1.2", true, PIN);
        check(((List<?>) Json.parse(list.json())).size() == 1);
        read(list, "192.168.1.4", MATCH);
        read(list, "192.168.1.1", X8);
        // An unanswered hint never appears, even at the deadline.
        String json = list.json();
        check(((List<?>) Json.parse(json)).size() == 3);
        result(json, 0, "192.168.1.4", true);
        result(json, 1, "192.168.1.1", false);
        result(json, 2, "192.168.1.5", false);
        check(!json.contains(PIN) && !json.contains(DEVICE) && !json.contains("mac")
                && !json.contains("9a-bc") && !json.contains("private label"));
        for (String unpaired : new String[]{null, "", "invalid"}) {
            X8CandidateList first = new X8CandidateList(unpaired);
            check(first.admit("10.0.1.32"));
            check(first.admit("10.0.1.33"));
            read(first, "10.0.1.32", X8);
            read(first, "10.0.1.33", MATCH);
            result(first.json(), 0, "10.0.1.32", false);
            result(first.json(), 1, "10.0.1.33", false);
        }
        System.out.println("PASS " + checks + " advertised candidate filters, identity and privacy checks. Zero live requests.");
    }
}
