package com.lab.x8;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.system.Os;
import java.io.File;
import java.io.IOException;
import java.security.GeneralSecurityException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/** Isolated app updater. No device host, state, EQ or diagnostics enter this component. */
@SuppressWarnings("deprecation") // versionCode and PackageManager flags must also support API 26.
final class Updates {
    private static final ExecutorService worker = Executors.newSingleThreadExecutor();
    private static final AtomicBoolean busy = new AtomicBoolean();
    private Updates() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("app-updates", Context.MODE_PRIVATE);
    }

    static boolean publicFeed(Context c) {
        return ReleaseFeed.PUBLIC_ID.equals(c.getPackageName());
    }

    static boolean supportsFeed(Context c) {
        return publicFeed(c) || "com.lab.x8".equals(c.getPackageName());
    }

    static boolean enabled(Context c) {
        if (!supportsFeed(c)) return false;
        SharedPreferences p = prefs(c);
        if (publicFeed(c)) return p.getBoolean("auto", true);
        return p.contains("credential") && p.getBoolean("auto", false);
    }

    private static File file(Context c, String name) {
        return new File(c.getFilesDir(), "updates/" + name);
    }

    private static File ready(Context c) { return file(c, "ready.apk"); }

    @SuppressWarnings("deprecation")
    private static PackageInfo installed(Context c) {
        try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0); }
        catch (PackageManager.NameNotFoundException e) { throw new IllegalStateException(); }
    }

    private static ReleaseFeed staged(Context c, int current) {
        try {
            ReleaseFeed f = ReleaseFeed.parse(prefs(c).getString("ready", ""), publicFeed(c));
            return f.versionCode > current && ready(c).isFile() && ready(c).length() == f.size ? f : null;
        } catch (IOException | RuntimeException e) { return null; }
    }

    private static void clearReady(Context c) {
        if (prefs(c).contains("ready")) {
            UpdateAlerts.clear(c);
            prefs(c).edit().remove("ready").apply();
        }
        ready(c).delete();
    }

    static void resume(Context c) {
        if (!supportsFeed(c)) return;
        Context app = c.getApplicationContext();
        SharedPreferences p = prefs(app);
        if (p.contains("ready") && staged(app, installed(app).versionCode) == null && !busy.get()) {
            clearReady(app);
            p.edit().remove("result").remove("checked").apply();
        }
        // The public app has no job or background polling. Clean up an obsolete
        // schedule if app settings have been restored from an older build.
        if (publicFeed(app)) {
            if (p.getBoolean("scheduled", false)) {
                UpdateJob.schedule(app, false);
                p.edit().remove("scheduled").apply();
            }
            return;
        }
        if (!enabled(app)) return;
        p.edit().putBoolean("scheduled", UpdateJob.schedule(app, true)).apply();
    }

    // Only allowlisted status fields cross the bridge. Release text is displayed as plain text.
    static String state(Context c) {
        PackageInfo here = installed(c);
        Map<String,Object> s = new LinkedHashMap<>();
        s.put("version", here.versionName);
        if (!supportsFeed(c)) {
            s.put("manualPackage", c.getPackageName());
            return Json.encode(s);
        }
        SharedPreferences p = prefs(c);
        ReleaseFeed f = p.contains("ready") ? staged(c, here.versionCode) : null;
        if (publicFeed(c)) s.put("publicPackage", c.getPackageName());
        s.put("configured", publicFeed(c) || p.contains("credential") ? 1 : 0);
        s.put("auto", enabled(c) ? 1 : 0);
        s.put("scheduled", p.getBoolean("scheduled", false) ? 1 : 0);
        boolean installing = InstallSession.active();
        s.put("busy", busy.get() || installing ? 1 : 0);
        s.put("installing", installing ? 1 : 0);
        s.put("allowed", allowed(c) ? 1 : 0);
        s.put("checked", p.getLong("checked", 0));
        s.put("success", p.getLong("success", 0));
        s.put("published", p.getString("published", ""));
        s.put("notifications", UpdateAlerts.allowed(c) ? 1 : 0);
        s.put("result", p.getString("result", ""));
        if (f != null) {
            s.put("ready", f.versionName);
            s.put("notes", f.notes);
            s.put("size", f.size);
            s.put("sha", f.sha256);
        }
        return Json.encode(s);
    }

    static boolean allowed(Context c) {
        try { return supportsFeed(c) && c.getPackageManager().canRequestPackageInstalls(); }
        catch (RuntimeException blocked) { return false; }
    }

    private static boolean submit(Runnable task, Runnable done) {
        if (InstallSession.active() || !busy.compareAndSet(false, true)) return false;
        worker.execute(() -> {
            try { task.run(); }
            finally { busy.set(false); done.run(); }
        });
        return true;
    }

    private static void result(Context c, String result) {
        prefs(c).edit().putString("result", result).apply();
    }

    private static void markReady(SharedPreferences prefs, ReleaseFeed verified) {
        // Release notes can change while a previously staged package is still valid.
        prefs.edit().putString("ready", verified.raw).putString("result", "ready").apply();
    }

    static void mode(Context c, boolean enable) {
        if (!supportsFeed(c) || busy.get() || InstallSession.active()) return;
        if (publicFeed(c)) {
            prefs(c).edit().putBoolean("auto", enable).apply();
            return;
        }
        if (!prefs(c).contains("credential")) return;
        if (!enable) UpdateAlerts.clear(c);
        prefs(c).edit().putBoolean("auto", enable).putBoolean("scheduled", UpdateJob.schedule(c, enable)).apply();
    }

    static void forget(Context c) {
        if (publicFeed(c)) return;
        Context app = c.getApplicationContext();
        submit(() -> {
            UpdateJob.schedule(app, false);
            clearReady(app);
            // Reconnecting to the same private feed must not repeat an alert or a dismissed prompt.
            SharedPreferences p = prefs(app);
            long notified = p.getLong("notified", 0), dismissed = p.getLong("dismissed", 0);
            p.edit().clear().putLong("notified", notified).putLong("dismissed", dismissed).commit();
            file(app, "incoming.apk").delete();
            try { UpdateSecret.remove(); }
            catch (GeneralSecurityException | RuntimeException e) { result(app, "key"); }
        }, () -> {});
    }

    private static boolean unmetered(Context c) {
        try {
            ConnectivityManager m = c.getSystemService(ConnectivityManager.class);
            if (m == null || m.isActiveNetworkMetered()) return false;
            NetworkCapabilities caps = m.getNetworkCapabilities(m.getActiveNetwork());
            return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
                    && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED);
        } catch (RuntimeException e) { return false; }
    }

    static boolean background(Context c, AtomicBoolean cancelled, Runnable done) {
        Context app = c.getApplicationContext();
        if (publicFeed(app) || !enabled(app) || !unmetered(app)) return false;
        long elapsed = System.currentTimeMillis() - prefs(app).getLong("checked", 0);
        if (elapsed >= 0 && elapsed < UpdateJob.DAY / 2) return false;
        return submit(() -> {
            if (check(app, null, cancelled) && !stopped(app, cancelled)) notifyVerified(app, false);
        }, done);
    }

    // No metering or time gate in the foreground. Only a successful read of the
    // current private feed can trigger automatic installation, never stale state.
    static boolean foreground(Context c, String newToken, boolean automatic, Runnable ready) {
        if (!supportsFeed(c) || (publicFeed(c) && newToken != null)) return false;
        Context app = c.getApplicationContext();
        AtomicBoolean verified = new AtomicBoolean();
        return submit(() -> {
            if (!automatic || enabled(app)) verified.set(check(app, newToken, null));
        }, () -> { if (verified.get()) ready.run(); });
    }

    // One durable acknowledgement per increasing version, shared by startup,
    // foreground polling and JobScheduler. A blocked background post consumes
    // nothing. Only a new successful verification can retry in the foreground.
    static synchronized void notifyVerified(Context c, boolean foreground) {
        if (!enabled(c) || (publicFeed(c) && !foreground)) return;
        SharedPreferences p = prefs(c);
        if (!"ready".equals(p.getString("result", ""))) return;
        ReleaseFeed release = staged(c, installed(c).versionCode);
        if (release == null || release.versionCode <= p.getLong("notified", 0)) return;
        if (UpdateAlerts.show(c, release.versionName, foreground))
            p.edit().putLong("notified", release.versionCode).apply();
    }

    static boolean autoInstallable(Context c) {
        if (publicFeed(c) || !enabled(c)) return false;
        SharedPreferences p = prefs(c);
        ReleaseFeed release = staged(c, installed(c).versionCode);
        return "ready".equals(p.getString("result", "")) && release != null
                && release.versionCode > p.getLong("dismissed", 0);
    }

    private static boolean stopped(Context c, AtomicBoolean cancel) {
        return cancel != null && (cancel.get() || !enabled(c) || !unmetered(c));
    }

    private static boolean check(Context app, String fresh, AtomicBoolean cancel) {
        SharedPreferences p = prefs(app);
        File tmp = file(app, "incoming.apk");
        try {
            boolean publicChannel = publicFeed(app);
            if (stopped(app, cancel) || (!publicChannel && fresh == null && !p.contains("credential"))) return false;
            p.edit().putLong("checked", System.currentTimeMillis()).apply();
            String token = publicChannel ? null : fresh != null ? fresh : UpdateSecret.open(p.getString("credential", ""));
            ReleaseFeed next = publicChannel ? ReleaseFeed.latestPublic() : ReleaseFeed.latest(token);
            if (stopped(app, cancel)) return false;
            if (!publicChannel && fresh != null) {
                // Only persist a credential after a successful read of the private feed.
                String vault = UpdateSecret.seal(token);
                if (!p.edit().putString("credential", vault).putBoolean("auto", true).commit()) {
                    result(app, "key"); return false;
                }
                p.edit().putBoolean("scheduled", UpdateJob.schedule(app, true)).apply();
            }
            p.edit().putString("published", next.versionName)
                    .putLong("success", System.currentTimeMillis()).apply();
            int current = installed(app).versionCode;
            if (next.versionCode <= current) {
                clearReady(app);
                result(app, next.versionCode == current ? "current" : "older");
                return false;
            }
            ReleaseFeed available = staged(app, current);
            if (available != null && available.versionCode == next.versionCode
                    && available.sha256.equals(next.sha256)) {
                try {
                    next.verifyBytes(ready(app));
                    UpdateInstaller.verify(app, ready(app), next.versionCode, next.versionName);
                    markReady(p, next);
                    return true;
                } catch (IOException invalid) { clearReady(app); }
            }
            if (available != null && available.versionCode > next.versionCode) {
                clearReady(app); result(app, "older"); return false;
            }
            clearReady(app);
            if (!tmp.getParentFile().isDirectory() && !tmp.getParentFile().mkdirs()) {
                result(app, "storage"); return false;
            }
            if (stopped(app, cancel)) return false;
            next.download(token, tmp);
            if (stopped(app, cancel)) return false;
            try { UpdateInstaller.verify(app, tmp, next.versionCode, next.versionName); }
            catch (IOException rejected) { result(app, "invalid"); return false; }
            if (stopped(app, cancel)) return false;
            try { Os.rename(tmp.getAbsolutePath(), ready(app).getAbsolutePath()); }
            catch (android.system.ErrnoException e) { result(app, "storage"); return false; }
            markReady(p, next);
            return true;
        } catch (ReleaseFeed.AccessException access) { result(app, "access"); }
        catch (ReleaseFeed.InvalidException invalid) { result(app, "invalid"); }
        catch (GeneralSecurityException e) { result(app, "key"); }
        catch (IOException network) { result(app, "network"); }
        catch (RuntimeException unexpected) { result(app, "failed"); }
        finally { tmp.delete(); }
        return false;
    }

    interface InstallReady { void verified(File file, ReleaseFeed release); }

    static void confirm(Context c, InstallReady callback) {
        if (!supportsFeed(c)) return;
        Context app = c.getApplicationContext();
        submit(() -> {
            ReleaseFeed f = staged(app, installed(app).versionCode);
            if (f == null) { clearReady(app); result(app, "invalid"); return; }
            // A stale cached file must not become installable through a bridge call.
            if (publicFeed(app)) {
                SharedPreferences p = prefs(app);
                String state = p.getString("result", "");
                if (!f.versionName.equals(p.getString("published", ""))
                        || !("ready".equals(state) || "cancelled".equals(state) || "installer".equals(state)))
                    return;
            }
            try {
                File apk = ready(app);
                f.verifyBytes(apk);
                UpdateInstaller.verify(app, apk, f.versionCode, f.versionName);
                callback.verified(apk, f);
            } catch (IOException | RuntimeException e) {
                clearReady(app);
                result(app, "invalid");
            }
        }, () -> {});
    }

    static void suppressRepeatPrompt(Context c) {
        ReleaseFeed f = staged(c, installed(c).versionCode);
        if (f != null) prefs(c).edit().putLong("dismissed", f.versionCode).apply();
    }

    static void installCancelled(Context c) {
        suppressRepeatPrompt(c);
        result(c, "cancelled");
    }
    static void installFailed(Context c) { result(c, "installer"); }
}
