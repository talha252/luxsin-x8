package com.lab.x8;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.util.List;
import java.util.Map;
import java.util.zip.GZIPOutputStream;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Synthetic responses only. No implementation of connect() is allowed to touch a network. */
public final class TransportTest {
    private static int checks;
    private static final String HOST = "192.168.1.100";
    private static final String SAMPLE = "{\"device\":\"Luxsin-X8\",\"version\":31,\"msgCount\":199}";
    // Created independently using Python base64.b64encode and bytes.translate.
    private static final String ENCODED = "nEVtkJkyj5erArVYmJqFNI1cIPprXMV5kJVFNI6gUsxFYHirOJZwC564OwCrAsQ2AJ3=";
    static final class Fake extends HttpURLConnection {
        private final byte[] body;
        private boolean closed, inspected;
        private int status = 200;
        private long len = -1;
        Fake(byte[] body) throws Exception {
            super(new URL("http://example.invalid/"));
            this.body = body;
        }
        @Override public void connect() { throw new AssertionError("Unexpected network connection"); }
        @Override public boolean usingProxy() { return false; }
        @Override public void disconnect() { closed = true; }
        @Override public int getResponseCode() throws SocketTimeoutException {
            inspected = true;
            if (status == -1) throw new SocketTimeoutException();
            if (status == -2) throw new SecurityException("redacted");
            return status;
        }
        @Override public long getContentLengthLong() { return len; }
        @Override public InputStream getInputStream() {
            if (status != 200) throw new AssertionError("Read an error or redirect body");
            return new ByteArrayInputStream(body);
        }
    }
    private static byte[] gzip(byte[] bytes) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (GZIPOutputStream zip = new GZIPOutputStream(out)) { zip.write(bytes); }
        return out.toByteArray();
    }
    private static void check(boolean test) {
        if (!test) throw new AssertionError("Failed check " + (checks+1));
        ++checks;
    }
    private static String result(String kind, Fake fake, String failure) {
        X8Client.Result value = new X8Client(HOST,kind).receive(fake);
        check(fake.closed && fake.inspected && !fake.getInstanceFollowRedirects());
        check(fake.getRequestMethod().equals("GET") && !fake.getDoOutput());
        check(!fake.getUseCaches() && fake.getConnectTimeout()>0 && fake.getReadTimeout()>0);
        check(value.ok == (failure == null));
        if (failure != null) check(value.json.equals("\"" + failure + "\""));
        return value.json;
    }
    private static String result(String kind, String input, String failure) throws Exception {
        return result(kind, new Fake(input.getBytes(UTF_8)), failure);
    }
    private static void rejected(String input) {
        try { Json.parse(input); throw new AssertionError("Accepted malformed JSON"); }
        catch (IllegalArgumentException ok) { ++checks; }
    }
    public static void main(String[] args) throws Exception {
        check(X8Protocol.recipeFor("t5","X8EQ1 t5 2 vocal_up bass_down"));
        check(X8Protocol.recipeFor("lyd5","X8EQ1 lyd5 3 sibilance_down warmth_up punch_up bass_up"));
        check(!X8Protocol.recipeFor("t5","X8EQ1 lyd5 2 vocal_up"));
        check(!X8Protocol.recipeFor("ip","X8EQ1 ip 2 bass_up"));
        check(!X8Protocol.recipeFor("lyd5","X8EQ1 lyd5 1 vocal_up\nvolume 99"));
        check(!X8Protocol.recipeFor("t5","X8EQ1 t5 2 bass_up unsupported"));
        check(!X8Protocol.designText("unrestricted clipboard input"));
        check(!X8Protocol.designText(null));
        check(X8Protocol.designText("Create a standalone listening EQ for my test\nMy request: clarity"));
        StringBuilder block = new StringBuilder("Preamp:-5dB");
        for (int i=1; i<=10; ++i)
            block.append("\nFilter ").append(i).append(": ON PEAK Fc 150 Hz Gain -2.5 dB Q 0.8");
        check(X8Protocol.designText(block.toString()));
        check(!X8Protocol.designText(block + "\nextra data"));
        String goals = "bass_down bass_up vocal_up vocal_down warmth_up warmth_down "
                + "treble_down treble_up sibilance_down punch_up\n";
        String handoff = "X8 EQ Studio · ChatGPT\nBeyerdynamic T5 (3rd gen) · PCM 44100 Hz · Preamp -2.5 dB\n"
                + "PEAK 150 Hz -1.4 dB Q 0.8\nHIGH_SHELF 12000 Hz 1.5 dB Q 0.71 OFF\nMy wish · Softer highs\n"
                + "Consider the current draft. Pick 1–4 compatible goals. Ask first if unclear.\n"
                + "If MCP is connected, call x8_design_eq with device, intensity and intents only.\n" + goals
                + "Avoid opposite goals and combining treble_up with sibilance_down.\n"
                + "Replace GOALS with space-separated IDs. Return just the one-line recipe.\nX8EQ1 t5 2 GOALS";
        check(X8Protocol.designText(handoff));
        check(!X8Protocol.designText(handoff.replace("PEAK 150", "PEAK " + HOST)));
        check(!X8Protocol.designText(handoff.replace("Softer highs", "Softer highs\nprivate")));
        check(!X8Protocol.designText(handoff + "\nvolume=100"));
        check(!X8Protocol.designText(handoff.replace("X8EQ1 t5 2", "X8EQ1 t5 7")));
        check(X8Protocol.designText("X8 EQ Studio · ChatGPT\nDynaudio LYD 5 · REF 48000 Hz · Preamp 0 dB\n"
                + "LOW_SHELF 55 Hz -3 dB Q 0.7\nİsteğim · Vokal biraz öne çıksın\n"
                + "Mevcut taslağı dikkate al. 1–4 uyumlu hedef seç. Belirsizse önce sor.\n"
                + "MCP bağlıysa x8_design_eq aracına yalnızca device, intensity ve intents gönder.\n" + goals
                + "Zıt hedefleri veya treble_up ile sibilance_down hedeflerini birlikte seçme.\n"
                + "GOALS yerine hedefleri boşlukla ayırarak yaz. Yalnızca tek satırlık tarifi döndür.\nX8EQ1 lyd5 1 GOALS"));
        String report = "X8 Monitor 0.28.0 | Read-only check\nsyncData ok 11 ms\nmsgCount ok 1 ms\n"
                + "syncPeq ok 120 ms\nFirmware ID 4294967295\nPresets 512 | Unreadable 1\nReconnects 2";
        check(X8Protocol.safeReport(report));
        String problem = "2026-12-20 02:00 page renderer stopped for memory in MainActivity";
        String withNote = report + "\nLast app problem " + problem;
        check(CrashNote.validReport(report, ""));
        check(CrashNote.validReport(withNote, problem));
        check(!CrashNote.validReport(withNote, ""));
        check(!CrashNote.validReport(withNote, problem + " changed"));
        check(!CrashNote.validReport(withNote + "\nextra", problem + "\nextra"));
        check(!CrashNote.validReport(withNote.replace("ok 11", "private 11"), problem));
        check(!CrashNote.validReport(null, problem));
        String longNote = new String(new char[CrashNote.MAX]).replace('\0', 'a');
        check(CrashNote.validReport(report + "\nLast app problem " + longNote, longNote));
        check(!CrashNote.validReport(report + "\nLast app problem " + longNote + "x", longNote + "x"));
        check(X8Protocol.safeReport("X8 Monitor 0.28.0 | Read-only check\nsyncData timeout 9000 ms\n"
                + "msgCount skipped\nsyncPeq skipped\nReconnects 0"));
        check(X8Protocol.safeReport(report.replace("ok 120", "conflict 120")));
        check(!X8Protocol.safeReport(null));
        check(!X8Protocol.safeReport(report + "\n"));
        check(!X8Protocol.safeReport(report.replace("ok 11", "10.0.0.25 11")));
        check(!X8Protocol.safeReport(report.replace("4294967295", "personal preset")));
        check(!X8Protocol.safeReport(report + "\n" + SAMPLE));
        for (String good : new String[]{HOST,"10.0.0.1","10.255.255.254","172.16.0.1","172.31.255.254"})
            check(X8Client.privateIp(good));
        for (String bad : new String[]{null,"","localhost","::1","127.0.0.1","169.254.0.1","172.15.1.1",
                "172.32.0.1","192.167.1.1","8.8.8.8","192.168.1.00","192.168.1.256","192.168.1.255",
                "192.168.1.0","10.2.3.4/","10.2.3.4:80","192.168.1.1?","192.168.1.1#",
                "10.2.3.4@a","010.2.3.5","10.2.3.4 ","10.2.3.4\n","10.2.3.4."}) check(!X8Client.privateIp(bad));
        check(X8Client.endpoint("counter").equals("/msgCount"));
        check(X8Client.endpoint("state").equals("/dev/info.cgi?action=syncData"));
        check(X8Client.endpoint("peq").equals("/dev/info.cgi?action=syncPeq"));
        for (String bad : new String[]{"sync","setting","msgAdd","state?test",null})
            check(X8Client.endpoint(bad)==null);
        for (String input : new String[]{"0","199","  199\r\n","4294967295","-1"})
            check(result("counter",input,null).equals(input.trim()));
        for (String bad : new String[]{"199.0","\"199\"","199 html","4294967296","", "{}"})
            result("counter",bad,"invalid_data");
        check(result("state", ENCODED, null).equals(SAMPLE));
        check(result("state", ENCODED.replace("=",""), null).equals(SAMPLE));
        check(result("state", new Fake(gzip(ENCODED.getBytes(UTF_8))), null).equals(SAMPLE));
        check(result("state", new Fake(gzip(SAMPLE.getBytes(UTF_8))), null).equals(SAMPLE));
        check(result("state", SAMPLE+"\n", null).equals(SAMPLE));
        result("state",SAMPLE.replace("Luxsin-X8","Other"),"wrong_device");
        for (String v : new String[]{"null","true","31.0","-1","4294967296","\"31\""})
            result("state",SAMPLE.replace("31,",v+","),"invalid_data");
        result("state",SAMPLE.replace("31,","0,"),null);
        result("state",SAMPLE.replace("31,","4294967295,"),null);
        result("state",SAMPLE.replace("31,","31,\"version\":32,"),"invalid_data");
        result("state",ENCODED+"!","invalid_data");
        result("state",new Fake(new byte[]{(byte)0xc3,0x20}),"invalid_data");
        result("state",new Fake(new byte[]{0x1f,(byte)0x8b,0x00}),"invalid_data");
        result("state",new Fake(gzip(new byte[262145])),"too_large");
        result("state",new Fake(new byte[262145]),"too_large");
        Fake huge = new Fake(new byte[0]);huge.len=262145;
        result("state", huge, "too_large");
        for (int status : new int[]{301,302,307,401,403,404,500,-1,-2}) {
            Fake f = new Fake(new byte[0]); f.status=status;
            result("state",f,status==-1?"timeout":status==-2?"denied":"http");
        }
        X8Client client = new X8Client(HOST, "state");
        client.cancel();
        Fake denied = new Fake(new byte[0]);
        check(!client.receive(denied).ok && denied.closed && !denied.inspected);
        String redacted = result("state","{\"device\":\"Luxsin-X8\",\"version\":1,\"mac\":\"sensitive\","
                + "\"bt_artist\":\"sensitive\",\"input\":6,\"output\":3,\"volume\":201,\"dsp_enable\":true}",null);
        check(redacted.equals("{\"device\":\"Luxsin-X8\",\"version\":1,\"output\":3,\"dsp_enable\":1}"));
        // The seven processing details are optional. Zero is a real value.
        String[] extras = {"color_bass_gain","color_mid_gain","color_treble_gain",
                           "loudness_bass_gain","loudness_treble_gain","loudness_threshold_gain","scene_value"};
        long[] mins = {-100,-100,-100,0,0,-40,0};
        long[] maxes = {100,100,100,100,100,0,4294967295L};
        for (int i=0; i<extras.length; i++) {
            String field = extras[i];
            String start = SAMPLE.substring(0,SAMPLE.length()-1) + ",\"" + field + "\":";
            for (long n : new long[]{mins[i],0,maxes[i]}) {
                String state = X8Protocol.sanitize("state",start+n+"}",true);
                check(Long.valueOf(n).equals(((Map<?,?>)Json.parse(state)).get(field)));
            }
            for (String n : new String[]{"null",Long.toString(maxes[i]+1),Long.toString(mins[i]-1)})
                check(X8Protocol.sanitize("state",start+n+"}").equals(SAMPLE));
        }
        for (String unknown : new String[]{"true","\"opaque\"","1.5"})
            check(X8Protocol.sanitize("state", SAMPLE.replace("199}", "199,\"scene_value\":"+unknown+"}")).equals(SAMPLE));
        result("state",SAMPLE.replace("199}", "199,\"color_bass_gain\":\"12\"}"),"invalid_data");
        String filters = "[{\"type\":\"PEAKING\",\"fc\":80,\"q\":0.7,\"gain\":-1.5,\"other\":\"secret\"}]";
        String presetName = "Ölçüm 🎧 </script> \"quoted\" \u2028";
        for (String value : new String[]{Json.encode(filters),filters}) {
            String peq = "{\"peqSelect\":0,\"peqEnable\":1,\"peq\":[{\"name\":"+Json.encode(presetName)
                    +",\"preamp\":-3.2,\"filters\":"+value+"}]}";
            String normalized = result("peq",peq,null);
            check(!normalized.contains("secret") && !normalized.contains("<") && !normalized.contains("\u2028"));
            Map<?,?> preset=(Map<?,?>)((List<?>)((Map<?,?>)Json.parse(normalized)).get("peq")).get(0);
            check(preset.get("name").equals(presetName));
            check(preset.get("filters") instanceof List);
        }
        result("peq","{\"peq\":[{\"name\":\"A\",\"filters\":[{\"type\":4,\"fc\":100,\"q\":0.7,\"gain\":2}]}]}",null);
        result("peq","{\"peq\":[{\"name\":\"Flat\",\"filters\":\"[]\"}]}",null);
        result("peq","{\"peq\":[{\"name\":\"Bad\",\"filters\":\"[}\"}]}","invalid_data");
        String mixed = result("peq","{\"peqSelect\":1,\"peq\":[{\"name\":\"private\",\"filters\":\"[}\"},"
                + "{\"name\":\"Second\",\"preamp\":0,\"filters\":[]}]}",null);
        Map<?,?> bank = (Map<?,?>) Json.parse(mixed);
        List<?> entries = (List<?>) bank.get("peq");
        check(!mixed.contains("private") && entries.size()==2);
        check(Long.valueOf(1).equals(((Map<?,?>)entries.get(0)).get("invalid")));
        check(Long.valueOf(1).equals(bank.get("peqSelect")));
        check("Second".equals(((Map<?,?>)entries.get(1)).get("name")));
        for(String bad : new String[]{"{\"x\":1,\"x\":2}","{\"x\":1,\"\\u0078\":2}","[1,,2]","[1,]",
                "{a:1}","1.","-01","1e","NaN","1e500","true false","\"\\ud800\"","\"\\udfff\"",
                "[[[[[[[[[[[[[[[[[[[[[[[[[[0]]]]]]]]]]]]]]]]]]]]]]]]]]"}) rejected(bad);
        System.out.println("PASS " + checks + " transport, wire decoding, privacy and validation assertions. Zero live requests.");
    }
}
