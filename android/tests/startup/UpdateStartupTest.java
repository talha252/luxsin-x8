package com.lab.x8;

import android.content.Context;
import java.io.*;
import java.net.*;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Only the Android boundaries are simulated. Feed parsing, hashing, staging and dispatch are real. */
final class InstallSession {
    static boolean active() { return false; }
}

final class UpdateJob {
    static final long DAY = 86400000L;
    static boolean schedule(Context context, boolean enable) {
        if (enable && Updates.publicFeed(context)) throw new AssertionError("Scheduled a public job");
        return enable;
    }
}

final class UpdateSecret {
    static String seal(String token) { return "fixture"; }
    static String open(String stored) throws java.security.GeneralSecurityException { return "github_pat_offline_fixture_value"; }
    static void remove() throws java.security.GeneralSecurityException {}
}

final class UpdateAlerts {
    static int delivered;
    static boolean permission;
    static String last;
    static boolean allowed(Context app) { return permission; }
    static boolean show(Context app, String version, boolean foreground) {
        if (!foreground && !permission) return false;
        delivered++;
        last = version;
        return true;
    }
    static void clear(Context app) {}
}

final class UpdateInstaller {
    static boolean accepted = true;
    static void verify(Context c, File file, int code, String name) throws IOException {
        if (!accepted || code <= 1700 || !("0." + code / 100 + "." + code % 100).equals(name))
            throw new IOException();
    }
}

public final class UpdateStartupTest extends URLStreamHandler {
    private static final String SHA = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
    private static final Path READY = Path.of("updates/ready.apk");
    private final Context app = new Context();
    private final ExecutorService worker;
    private int status = 200, version = 1700, checks, downloads, callbacks;
    private String body = "abc", notes = "Test";
    private boolean wrongPackage;

    private UpdateStartupTest() throws ReflectiveOperationException {
        // A queue barrier observes completion even when a check must NOT run its success callback.
        var field = Updates.class.getDeclaredField("worker");
        field.setAccessible(true);
        worker = (ExecutorService)field.get(null);
    }

    private void awaitWorker() throws Exception {
        worker.submit(() -> {}).get(3, TimeUnit.SECONDS);
    }

    private static void require(boolean ok, String reason) {
        if (!ok) throw new AssertionError(reason);
    }

    @Override protected URLConnection openConnection(URL url) {
        throw new AssertionError("Unmocked connection");
    }

    @Override protected URLConnection openConnection(URL url, Proxy proxy) {
        boolean pub = Updates.publicFeed(app);
        boolean feed = url.getPath().endsWith(pub ? "/X8-Monitor.json" : "/stable.json");
        if (pub) {
            String label = "v0." + version / 100 + "." + version % 100;
            String path = feed ? "latest/download/X8-Monitor.json" :
                    "download/" + label + "/X8-Monitor-" + label + ".apk";
            require(url.toString().equals("https://github.com/talha252/luxsin-x8/releases/" + path),
                    "Public updater used a different URL");
        }
        if (feed) checks++;
        else downloads++;
        String packageName = pub && !wrongPackage ? ReleaseFeed.PUBLIC_ID : "com.lab.x8";
        String response = feed ? "{\"schema\":1,\"package\":" + Json.encode(packageName)
                + ",\"size\":3,\"notes\":" + Json.encode(notes) + ","
                + "\"versionCode\":" + version + ",\"versionName\":\"0." + version / 100
                + "." + version % 100 + "\",\"sha256\":\"" + SHA + "\"}" : body;
        return new HttpURLConnection(url) {
            @Override public void connect() { throw new AssertionError("No network"); }
            @Override public boolean usingProxy() { return false; }
            @Override public void disconnect() {}
            @Override public int getResponseCode() {
                if (pub) require(getRequestProperty("Authorization") == null, "Public credentials sent");
                return status;
            }
            @Override public InputStream getInputStream() { return new ByteArrayInputStream(response.getBytes(UTF_8)); }
        };
    }

    private void launch(String expected, int reads, int apks, int ready) throws Exception {
        int before = checks, fetched = downloads, calls = callbacks;
        Updates.resume(app);
        Updates.foreground(app, null, true, () -> callbacks++);
        awaitWorker();
        require(checks - before == reads && downloads - fetched == apks, "Wrong requests for " + expected);
        require(callbacks - calls == ready, "Wrong install callbacks for " + expected);
        String result = app.prefs.getString("result", "");
        require(expected.equals(result), "Expected " + expected + ", got " + result);
        require(!Files.exists(Path.of("updates/incoming.apk")), "Temporary APK left behind");
    }

    // A development variant must never fetch or install either channel.
    private void testSeparateInstall() throws Exception {
        int before = checks, fetched = downloads, calls = callbacks;
        long checked = app.prefs.getLong("checked", 0);
        app.packageName = "com.example.other";
        app.network.metered = false;
        app.prefs.edit().remove("scheduled").remove("checked").apply();
        Updates.resume(app);
        Updates.mode(app, true);
        require(!Updates.enabled(app) && !Updates.allowed(app) && !Updates.autoInstallable(app)
                && !app.prefs.contains("scheduled"), "Separate app enabled legacy updates");
        require(Json.parse(Updates.state(app)).equals(java.util.Map.of(
                "version", "0.17.0", "manualPackage", app.packageName)), "Wrong separate app status");
        require(!Updates.foreground(app, null, true, () -> callbacks++), "Startup check ran");
        require(!Updates.foreground(app, null, false, () -> callbacks++), "Manual check ran");
        require(!Updates.foreground(app, "github_pat_offline_fixture_value", false, () -> callbacks++),
                "Legacy feed setup ran");
        require(!Updates.background(app, new AtomicBoolean(), () -> callbacks++), "Background check ran");
        Updates.notifyVerified(app, true);
        Updates.confirm(app, (file, release) -> callbacks++);
        awaitWorker();
        require(checks == before && downloads == fetched && callbacks == calls && UpdateAlerts.delivered == 0,
                "Separate app contacted the feed, notified or offered an install");
        app.packageName = "com.lab.x8";
        app.network.metered = true;
        app.prefs.edit().putBoolean("scheduled", true).putLong("checked", checked).apply();
    }

    private void test() throws Exception {
        launch("", 0, 0, 0); // Disconnected.
        app.prefs.edit().putString("credential", "fixture").apply();
        Updates.mode(app, true);
        launch("current", 1, 0, 0);
        Updates.notifyVerified(app, true);
        require(UpdateAlerts.delivered == 0, "Same version notified");
        require("0.17.0".equals(app.prefs.getString("published", "")), "Current release label");
        version = 1701;
        launch("ready", 1, 1, 1);
        require("0.17.1".equals(app.prefs.getString("published", "")), "New release label");
        long read = app.prefs.getLong("success", 0);
        require(read > 0, "Missing last successful feed read");
        Updates.notifyVerified(app, false);
        require(UpdateAlerts.delivered == 0, "Background bypassed notification permission");
        require(Updates.autoInstallable(app), "Verified update should be eligible"); // Same day, still metered.
        require(Files.readString(READY).equals("abc"), "APK not staged");
        testSeparateInstall();
        app.network.metered = false;
        require(!Updates.background(app, new AtomicBoolean(), () -> {}), "Recent background check ran");
        app.prefs.edit().remove("checked").apply();
        app.network.metered = true;
        require(!Updates.background(app, new AtomicBoolean(), () -> {}), "Metered background check ran");
        Updates.mode(app, false);
        launch("ready", 0, 0, 0); // Paused with an existing APK.
        Updates.mode(app, true);
        status = 403;
        launch("access", 1, 0, 0);
        Updates.notifyVerified(app, true);
        require(!Updates.autoInstallable(app) && UpdateAlerts.delivered == 0, "Stale cache notified");
        require(app.prefs.getLong("success", 0) == read, "Failure changed success timestamp");
        require(Files.exists(READY), "Staged update missing after access error");
        status = 200;
        notes = "Revised instructions";
        launch("ready", 1, 0, 1); // Reuse only after rechecking the feed.
        require(Updates.state(app).contains(notes), "Reused APK retained stale release notes");
        Updates.notifyVerified(app, true);
        require(UpdateAlerts.delivered == 1 && "0.17.1".equals(UpdateAlerts.last), "First notice missing");
        Updates.installCancelled(app);
        launch("ready", 1, 0, 1);
        Updates.notifyVerified(app, true);
        require(UpdateAlerts.delivered == 1 && !Updates.autoInstallable(app), "Repeated notice or installer");
        Files.writeString(READY, "xyz");
        body = "xyz";
        launch("invalid", 1, 1, 0); // Both cache and download are the right size with a bad digest.
        require(!Files.exists(READY), "Bad digest promoted");
        body = "abc";
        UpdateInstaller.accepted = false;
        launch("invalid", 1, 1, 0);
        require(!Files.exists(READY), "Rejected signer promoted");
        UpdateInstaller.accepted = true;
        launch("ready", 1, 1, 1);
        UpdateInstaller.accepted = false;
        int before = callbacks;
        Updates.confirm(app, (file, release) -> callbacks++);
        awaitWorker();
        require(callbacks == before && !Files.exists(READY), "Signer rejection ignored at handoff");
        UpdateInstaller.accepted = true;
        app.network.metered = false;
        app.prefs.edit().remove("checked").apply();
        AtomicBoolean finished = new AtomicBoolean();
        require(Updates.background(app, new AtomicBoolean(), () -> finished.set(true)), "Due job skipped");
        awaitWorker();
        require(finished.get() && Files.exists(READY), "Unmetered job failed to stage");
        require(UpdateAlerts.delivered == 1, "An old update was announced twice");
        version = 1702;
        UpdateAlerts.permission = true;
        app.prefs.edit().remove("checked").apply();
        require(Updates.background(app, new AtomicBoolean(), () -> {}), "Second background check skipped");
        awaitWorker();
        require(UpdateAlerts.delivered == 2 && "0.17.2".equals(UpdateAlerts.last), "No background alert");
        launch("ready", 1, 0, 1);
        Updates.notifyVerified(app, true);
        require(UpdateAlerts.delivered == 2 && Updates.autoInstallable(app), "Suppressed new install or duplicate notice");
        version = 1703;
        UpdateInstaller.accepted = false;
        launch("invalid", 1, 1, 0);
        Updates.notifyVerified(app, true);
        require(UpdateAlerts.delivered == 2, "Unverified build notified");
        UpdateInstaller.accepted = true;
        launch("ready", 1, 1, 1);
        Updates.mode(app, false);
        Updates.notifyVerified(app, true);
        require(UpdateAlerts.delivered == 2, "Paused auto updates notified");
        Updates.mode(app, true);
        launch("ready", 1, 0, 1);
        Updates.notifyVerified(app, true);
        require(UpdateAlerts.delivered == 3, "Missing next verified release");
        Updates.suppressRepeatPrompt(app);
        Updates.forget(app);
        awaitWorker();
        require(!Updates.enabled(app) && !app.prefs.contains("credential") && !Files.exists(READY),
                "Disconnect did not remove the connection and verified build");
        require(Updates.foreground(app, "github_pat_offline_fixture_value", false, () -> callbacks++),
                "Reconnect failed");
        awaitWorker();
        Updates.notifyVerified(app, true);
        require(UpdateAlerts.delivered == 3 && !Updates.autoInstallable(app) && Files.exists(READY),
                "Reconnect repeated a notice or installer prompt");
        version = 1800;
        launch("ready", 1, 1, 1);
        Updates.notifyVerified(app, true);
        require(UpdateAlerts.delivered == 4 && "0.18.0".equals(UpdateAlerts.last)
                && Updates.autoInstallable(app), "Minor version change missed");
        launch("ready", 1, 0, 1);
        Updates.notifyVerified(app, true);
        require(UpdateAlerts.delivered == 4, "Duplicate notice after minor version change");
        version = 1400;
        launch("older", 1, 0, 0);
        Updates.notifyVerified(app, true);
        require(UpdateAlerts.delivered == 4, "Rollback notified");
        require(!Files.exists(READY), "Previously staged APK survived a withdrawn release");
    }

    private void publicApp() throws Exception {
        app.packageName = ReleaseFeed.PUBLIC_ID;
        app.installedCode = version = 2600;
        app.prefs.edit().clear().apply();
        UpdateAlerts.delivered = 0;
        UpdateAlerts.permission = true;
        require(Updates.enabled(app), "Launch checks should default on without credentials");
        require(!Updates.foreground(app, "github_pat_offline_fixture_value", false, () -> callbacks++),
                "Legacy setup accepted");
        require(!Updates.background(app, new AtomicBoolean(), () -> {}), "Unexpected background job");
        launch("current", 1, 0, 0);
        require(!app.prefs.contains("scheduled") && !app.prefs.contains("credential"), "Unexpected config");
        require(Updates.state(app).contains("\"publicPackage\":\"com.talha252.x8monitor\""),
                "Missing public identifier");

        // v0.25.0 has no public manifest. Do not fall back to the original feed.
        status = 404;
        launch("access", 1, 0, 0);
        status = 200;
        version = 2500;
        launch("older", 1, 0, 0);
        version = 2601;
        wrongPackage = true;
        launch("invalid", 1, 0, 0);
        wrongPackage = false;
        body = "xyz";
        launch("invalid", 1, 1, 0);
        body = "abc";
        UpdateInstaller.accepted = false;
        launch("invalid", 1, 1, 0);
        UpdateInstaller.accepted = true;
        launch("ready", 1, 1, 1);
        require(!Updates.autoInstallable(app), "Public APK would silently install");
        Updates.notifyVerified(app, false);
        require(UpdateAlerts.delivered == 0, "Public background notice");
        Updates.notifyVerified(app, true);
        launch("ready", 1, 0, 1);
        Updates.notifyVerified(app, true);
        require(UpdateAlerts.delivered == 1, "Missing or duplicate notice");
        status = 404;
        launch("access", 1, 0, 0);
        int before = callbacks;
        Updates.confirm(app, (file, release) -> callbacks++);
        awaitWorker();
        require(before == callbacks, "Stale cached update could install");
        status = 200;
        Updates.mode(app, false);
        launch("access", 0, 0, 0);
        require(Updates.foreground(app, null, false, () -> callbacks++), "Check now unavailable");
        awaitWorker();
        require(callbacks == before + 1 && !Updates.enabled(app), "Manual verification failed");
        Updates.confirm(app, (file, release) -> callbacks++);
        awaitWorker();
        require(callbacks == before + 2, "Manual installation blocked when auto check paused");
        app.installedCode = 2601;
        Updates.mode(app, true);
        launch("current", 1, 0, 0);
        require(!Files.exists(READY), "Old staged copy survived update");
        // Upgrade from the first public launch-check build directly to EQ Studio.
        app.installedCode = 2600;
        version = 2700;
        launch("ready", 1, 1, 1);
        require("0.27.0".equals(app.prefs.getString("published", "")), "Wrong EQ Studio version");
        require(!Updates.autoInstallable(app), "New minor version silently installed");
        app.installedCode = version;
        launch("current", 1, 0, 0);
        require(!Files.exists(READY), "Studio APK remained staged after installing");
        version = 2800;
        launch("ready", 1, 1, 1);
        require("0.28.0".equals(app.prefs.getString("published", "")), "Wrong assistant version");
        require(!Updates.autoInstallable(app), "Assistant could install silently");
        launch("ready", 1, 0, 1);
        app.installedCode = version;
        launch("current", 1, 0, 0);
        require(!Files.exists(READY), "Assistant APK remained staged after installing");
        version = 2600;
        launch("older", 1, 0, 0);
        require(!Files.exists(READY), "Old public APK offered as an update");
    }

    public static void main(String[] args) throws Exception {
        UpdateStartupTest test = new UpdateStartupTest();
        URL.setURLStreamHandlerFactory(protocol -> test);
        try {
            test.test();
            test.publicApp();
            System.out.println("PASS public launch checks, isolation, explicit installs, no background requests, no credentials");
            System.out.println("PASS foreground/background release changes, deduplication, dismissals, timestamps, cache, access, digest and signer rejection");
        } finally {
            test.worker.shutdownNow();
        }
    }
}
