package com.lab.x8;

import android.annotation.TargetApi;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Handler;
import android.os.Looper;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.ref.WeakReference;
import java.util.concurrent.atomic.AtomicReference;

/** Android 12+ verified self-update. Only the system installer receives the callback token. */
public final class InstallSession extends BroadcastReceiver {
    private static final String ACTION = "com.lab.x8.INSTALL.";
    private static final AtomicReference<Attempt> current = new AtomicReference<>();

    private static final class Attempt {
        final int id, generation;
        final WeakReference<UpdatePanel> panel;
        boolean prompted;
        Attempt(int id, UpdatePanel panel, int generation) {
            this.id = id;
            this.panel = new WeakReference<>(panel);
            this.generation = generation;
        }
    }

    static boolean active() { return current.get() != null; }

    private static void abandon(Context app, int id) {
        try { app.getPackageManager().getPackageInstaller().abandonSession(id); }
        catch (RuntimeException ignored) { /* Android may already have finished. */ }
    }

    /** Runs inside the serialized verifier. A failed session leaves the manual path available. */
    @TargetApi(31)
    static void begin(Context app, UpdatePanel panel, int generation, File apk, ReleaseFeed release) {
        if (!panel.canInstall(generation) || active()) return;
        Attempt attempt = null;
        boolean committed = false;
        try {
            PackageInstaller installer = app.getPackageManager().getPackageInstaller();
            PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(
                    PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            params.setAppPackageName(app.getPackageName());
            params.setSize(release.size);
            params.setRequireUserAction(Updates.publicFeed(app)
                    ? PackageInstaller.SessionParams.USER_ACTION_REQUIRED
                    : PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
            int id = installer.createSession(params);
            attempt = new Attempt(id, panel, generation);
            if (!current.compareAndSet(null, attempt)) return;
            try (PackageInstaller.Session session = installer.openSession(id)) {
                try (InputStream in = new FileInputStream(apk);
                     OutputStream out = session.openWrite("base.apk", 0, release.size)) {
                    byte[] buffer = new byte[32768];
                    for (int n; (n = in.read(buffer)) != -1;) out.write(buffer, 0, n);
                    session.fsync(out);
                }
                try (InputStream staged = session.openRead("base.apk")) {
                    release.verifyStream(staged);
                }
                // The system fills status extras. Scope this mutable sender to a private
                // component and a single session, preserving it across approval and completion.
                Intent result = new Intent(app, InstallSession.class).setAction(ACTION + id);
                PendingIntent callback = PendingIntent.getBroadcast(app, id, result,
                        PendingIntent.FLAG_CANCEL_CURRENT | PendingIntent.FLAG_MUTABLE);
                if (!panel.canInstall(generation) || !Updates.allowed(app)
                        || (!Updates.publicFeed(app) && !Updates.enabled(app)))
                    return;
                session.commit(callback.getIntentSender());
                committed = true;
                final Attempt submitted = attempt;
                new Handler(Looper.getMainLooper()).postDelayed(() -> {
                    if (current.compareAndSet(submitted, null)) {
                        abandon(app, id);
                        Updates.installFailed(app);
                    }
                }, 300000L);
            }
        } catch (IOException | RuntimeException unavailable) {
            Updates.installFailed(app);
        } finally {
            if (!committed && attempt != null) {
                current.compareAndSet(attempt, null);
                abandon(app, attempt.id);
            }
        }
    }

    @Override @SuppressWarnings("deprecation")
    public void onReceive(Context context, Intent result) {
        Context app = context.getApplicationContext();
        int id = result.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -1);
        if (id < 0 || !(ACTION + id).equals(result.getAction())) return;
        int status = result.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        Attempt attempt = current.get();
        if (attempt == null || attempt.id != id) {
            // A process restart invalidates the foreground approval context.
            if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) abandon(app, id);
            return;
        }
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            if (attempt.prompted) return;
            attempt.prompted = true;
            UpdatePanel panel = attempt.panel.get();
            Intent prompt = result.getParcelableExtra(Intent.EXTRA_INTENT);
            if (panel != null && prompt != null && (Updates.publicFeed(app) || Updates.enabled(app))
                    && panel.approve(attempt.generation, prompt)) return;
            if (current.compareAndSet(attempt, null)) {
                abandon(app, id);
                Updates.installCancelled(app);
            }
        } else if (current.compareAndSet(attempt, null)) {
            if (status == PackageInstaller.STATUS_FAILURE_ABORTED) Updates.installCancelled(app);
            else if (status != PackageInstaller.STATUS_SUCCESS) Updates.installFailed(app);
        }
    }
}
