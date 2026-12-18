package com.lab.x8;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.zip.GZIPOutputStream;
import static java.nio.charset.StandardCharsets.UTF_8;

/** In-memory X8 responses only. All identifiers are synthetic. */
public final class X8IdentityTest {
    private static final String ADDRESS = "02:a1:b2:c3:d4:e5";
    private static final String ID = "2f933679bd58e5a4e4c6020762fe4a33946c1c479013729a03cdbf7adb7d917e";
    private static final String ROUTE = "\"version\":31,\"input\":1,\"output\":2,\"volume\":76,"
            + "\"dacGain\":0,\"msgCount\":9";
    private static final String FLAGS = "\"peqSelect\":0,\"peqEnable\":1";
    private static final String STATE = "{\"device\":\"Luxsin-X8\"," + ROUTE + "," + FLAGS
            + ",\"screenLight\":1,\"audioFormat\":\"PCM 48 kHz\",\"audio_enable\":1,\"dsp_enable\":1}";
    private static final String FIRST = "{\"name\":\"A\",\"autoPre\":0,\"preamp\":0,\"filters\":[]}";
    private static final String SECOND = FIRST.replace("\"A\"", "\"B\"");
    private static final String BANK = "{\"msgCount\":9," + FLAGS + ",\"peq\":[" + FIRST + "," + SECOND + "]}";
    private static final String LIVE = STATE.substring(0, STATE.length()-1)
            + ",\"peq\":[" + FIRST.replace("{", "{\"canDel\":0,") + "]}";
    private static final String SELECT = "{" + ROUTE + "," + FLAGS + ",\"slot\":1,\"prior\":" + FIRST
            + ",\"preset\":" + SECOND + "}";
    private static final String ENABLE = "{\"version\":31,\"output\":2,\"peqSelect\":0,\"name\":\"A\"}";
    private static final String STEP = "{" + ROUTE + ",\"direction\":-1}";
    private static final String CONTROL = "{\"key\":\"screenLight\",\"value\":0,\"before\":" + STATE + "}";
    private static final String RESTORE = "{\"op\":\"restore\",\"state\":" + STATE
            + ",\"bank\":" + X8Protocol.sanitize("peq", LIVE) + "}";
    private static final String ACK = "Settings updated";
    private static final String HOST = "192.168.3.8";
    private static int checks;

    private static String with(String json, String mac) {
        return "{\"mac\":" + Json.encode(mac) + "," + json.substring(1);
    }

    private static void check(boolean ok) {
        if (!ok) throw new AssertionError("X8 identity assertion " + (checks + 1));
        checks++;
    }

    private static final class Device implements X8Client.Connections {
        final String[] bodies;
        int requests, writes;
        byte[] gzip;
        final X8Client client = new X8Client(HOST, "state", this).pin(ID);
        Device(String... bodies) { this.bodies = bodies; }

        @Override public HttpURLConnection open(URL url) {
            int i = requests++;
            check(i < bodies.length);
            if (url.getQuery() == null || url.getQuery().startsWith("action=setting&")) writes++;
            return new HttpURLConnection(url) {
                @Override public void connect() { throw new AssertionError("Network disabled"); }
                @Override public boolean usingProxy() { return false; }
                @Override public void disconnect() {}
                @Override public int getResponseCode() { return 200; }
                @Override public OutputStream getOutputStream() { return new ByteArrayOutputStream(); }
                @Override public InputStream getInputStream() {
                    return new ByteArrayInputStream(gzip == null ? bodies[i].getBytes(UTF_8) : gzip);
                }
            };
        }

        void rejected(X8Client.Result result, int expectedWrites) {
            check(!result.ok && "\"wrong_device\"".equals(result.json));
            check(requests == bodies.length && writes == expectedWrites && client.identity().isEmpty());
        }
    }

    public static void main(String[] args) throws Exception {
        for (String spelling : new String[]{ADDRESS, "02-A1-B2-C3-D4-E5", "02a1B2c3D4e5"}) {
            check(X8Identity.digest(spelling).equals(ID));
            Device first = new Device(with(STATE, spelling));
            X8Client.Result raw = first.client.pin("").read();
            check(raw.ok && raw.json.equals(X8Protocol.sanitize("state", STATE)));
            check(ID.equals(first.client.identity()) && X8Identity.valid(first.client.identity()));
            Device moved = new Device(with(STATE, spelling));
            X8Client same = new X8Client("10.4.1.27", "state", moved).pin(first.client.identity());
            check(same.read().ok && ID.equals(same.identity()) && moved.requests == 1);
        }
        for (Object invalid : new Object[]{null, 1234L, false, "sensitive", "", "000000000000",
                "FFFFFFFFFFFF", "01:02:03:04:05:06", "02-00-00-00-00-00", "02:A1-B2:C3:D4:E5",
                ADDRESS + "\n", " " + ADDRESS, "02:A1:B2:C3:D4:E", "02a1b2c3d4e50", "02A1B2C3D4ez"}) {
            check(X8Identity.digest(invalid).isEmpty());
        }
        for (String pin : new String[]{null, ID.toUpperCase(java.util.Locale.ROOT), "bad", ID + "0", ADDRESS}) {
            check(!X8Identity.valid(pin));
            Device device = new Device(with(STATE, ADDRESS));
            device.rejected(device.client.pin(pin).read(), 0);
        }
        check(!X8Identity.valid(""));
        // No pin supports firmware omitting an ID, but no identity may be learned from it.
        Device legacy = new Device(STATE, with(STATE, "sensitive"));
        check(legacy.client.pin("").read().ok && legacy.client.identity().isEmpty());
        check(legacy.client.read().ok && legacy.client.identity().isEmpty());
        Device wrongModel = new Device(with(STATE.replace("Luxsin-X8", "Luxsin-X9"), ADDRESS));
        wrongModel.rejected(wrongModel.client.pin("").read(), 0);
        Device badVersion = new Device(with(STATE.replace("31,", "-1,"), ADDRESS));
        check(!badVersion.client.pin("").read().ok && badVersion.client.identity().isEmpty());

        // Independent custom Base64 fixture with an X8 model, version and MAC.
        String encoded = "nEVtkJkyj5erArVYmJqFNI1cIPprXMV5kJVFNI6gUsxFYHirOIRsUsxrYPU8jdQ8jsU8jFY8kPC8kderoC==";
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (GZIPOutputStream zip = new GZIPOutputStream(out)) { zip.write(encoded.getBytes(UTF_8)); }
        Device compressed = new Device("");
        compressed.gzip = out.toByteArray();
        X8Client.Result response = compressed.client.read();
        check(response.ok && "{\"device\":\"Luxsin-X8\",\"version\":31}".equals(response.json));
        check(ID.equals(compressed.client.identity()));

        String known = with(STATE, ADDRESS), same = with(LIVE, ADDRESS);
        for (String other : new String[]{null, "02:a1:b2:c3:d4:e6", "sensitive"}) {
            String state = other == null ? STATE : with(STATE, other);
            String sync = other == null ? LIVE : with(LIVE, other);
            Device drift = new Device(known, state);
            check(drift.client.read().ok);
            drift.rejected(drift.client.read(), 0);
            Device volume = new Device(state);
            volume.rejected(volume.client.stepVolume(STEP, () -> true), 0);
            Device controls = new Device(state);
            controls.rejected(controls.client.changeControl(CONTROL, () -> true), 0);
            Device live = new Device(sync);
            live.rejected(live.client.liveEq(RESTORE, () -> true), 0);
            Device enable = new Device(known, BANK, state);
            enable.rejected(enable.client.enablePeq(ENABLE, () -> true), 0);
            Device select = new Device(known, BANK, state);
            select.rejected(select.client.selectPeq(SELECT, () -> true), 0);

            Device lostVolume = new Device(known, ACK, state);
            lostVolume.rejected(lostVolume.client.stepVolume(STEP, () -> true), 1);
            Device lostControl = new Device(known, ACK, state);
            lostControl.rejected(lostControl.client.changeControl(CONTROL, () -> true), 1);
            Device lostLive = new Device(same, ACK, sync);
            lostLive.rejected(lostLive.client.liveEq(RESTORE, () -> true), 1);
        }
        Device volume = new Device(known, ACK, known.replace("76,", "75,"));
        check(volume.client.stepVolume(STEP, () -> true).ok && volume.writes == 1);
        Device live = new Device(same, ACK, same);
        X8Client.Result verified = live.client.liveEq(RESTORE, () -> true);
        check(verified.ok && verified.json.equals(X8Protocol.sanitize("sync", LIVE)));
        check(!verified.json.contains(ID) && !verified.json.contains(ADDRESS) && live.writes == 1);
        System.out.println("PASS " + checks + " X8 identity checks. No live requests.");
    }
}
