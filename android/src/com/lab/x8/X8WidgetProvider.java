package com.lab.x8;

import android.app.KeyguardManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Network;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;

import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.util.HashSet;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * One native, identity-pinned X8 session shared by all launcher instances.
 * Periodic updates and resizing never make a change. A command always starts
 * with a real, unlocked tap and ends before the broadcast deadline.
 */
public final class X8WidgetProvider extends AppWidgetProvider {
    static final String OPEN_DIAL = "com.lab.x8.WIDGET_DIAL";
    private static final String TAP = "com.lab.x8.WIDGET_TAP.";
    private static final String STORE = "widget";
    private static final String STATE = "display";
    private static final String REVISION = "revision";
    private static final long TIMEOUT = 7500L;
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final ExecutorService WORK = Executors.newSingleThreadExecutor();
    private static final ExecutorService CLOSE = Executors.newSingleThreadExecutor();
    private static volatile Job active;
    private static Runnable repaint;
    // Main thread only. Query once after process creation, then let Android's
    // enabled/disabled callbacks track whether any launcher uses this widget.
    private static Boolean hasWidgets;
    private static final HashSet<X8Client> foregroundWrites = new HashSet<>();

    // Both activities and widget broadcasts run on the main thread. A tap
    // during an outstanding write must never queue a second adjustment.
    static void writing(X8Client job) {
        foregroundWrites.add(job);
        cancelTap();
    }

    static void finished(X8Client job) {
        foregroundWrites.remove(job);
    }

    static PendingIntent tap(Context context, int widgetId, WidgetState state, String action) {
        if ("open".equals(action) || "dial".equals(action)) {
            Intent open = new Intent(context, MainActivity.class)
                    .setAction("dial".equals(action) ? OPEN_DIAL : Intent.ACTION_MAIN)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP
                            | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            return PendingIntent.getActivity(context, widgetId, open, PendingIntent.FLAG_IMMUTABLE);
        }
        if (!"refresh".equals(action) && !WidgetState.command(action)) throw new IllegalArgumentException();
        Intent tap = new Intent(context, X8WidgetProvider.class).setAction(TAP + action)
                .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
        // Disabled controls and the refresh icon share this read-only intent.
        if ("refresh".equals(action))
            return PendingIntent.getBroadcast(context, widgetId, tap, PendingIntent.FLAG_IMMUTABLE);
        tap.putExtra(REVISION, state.revision);
        // Do not substitute a new target into a previously displayed button.
        return PendingIntent.getBroadcast(context, widgetId, tap,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_CANCEL_CURRENT);
    }

    private static SharedPreferences store(Context app) {
        return app.getSharedPreferences(STORE, Context.MODE_PRIVATE);
    }

    static boolean volumeLocked(Context app) {
        return app.getSharedPreferences("local", Context.MODE_PRIVATE).getBoolean("volumeLocked", false);
    }

    static void preferencesChanged(Context app) {
        if (active == null && installed(app, 0)) render(app, cached(app, link(app)));
    }

    private static X8Link link(Context app) {
        SharedPreferences p = app.getSharedPreferences("local", Context.MODE_PRIVATE);
        return new X8Link(p.getString("ip", ""), p.getString("x8Identity", ""),
                p.getBoolean("x8Verified", false), p.getBoolean("x8Auto", true));
    }

    private static boolean preview(Context app, X8Link link, int output) {
        SharedPreferences p = app.getSharedPreferences("local", Context.MODE_PRIVATE);
        String key = p.getString("eqAlias." + link.identity, link.identity);
        return p.getBoolean("preview." + key + "." + output, false);
    }

    private static boolean unlocked(Context app) {
        KeyguardManager lock = app.getSystemService(KeyguardManager.class);
        PowerManager power = app.getSystemService(PowerManager.class);
        return power != null && power.isInteractive() && lock != null
                && !lock.isKeyguardLocked() && !lock.isDeviceLocked();
    }

    private static int[] ids(Context app) {
        try {
            return AppWidgetManager.getInstance(app)
                    .getAppWidgetIds(new ComponentName(app, X8WidgetProvider.class));
        } catch (RuntimeException hostGone) {
            return new int[0];
        }
    }

    private static boolean installed(Context app, int id) {
        for (int installed : ids(app)) if (id == installed || id == 0) return true;
        return false;
    }

    private static WidgetState cached(Context app, X8Link link) {
        SharedPreferences p = store(app);
        boolean tr = p.getBoolean("tr", "tr".equals(Locale.getDefault().getLanguage()));
        if (!link.paired()) return WidgetState.empty("unpaired", tr);
        WidgetState state = WidgetState.decode(p.getString(STATE, ""), tr);
        if (!state.belongsTo(link)) return WidgetState.empty("stale", tr);
        if (!state.fresh(System.currentTimeMillis(), SystemClock.elapsedRealtime())
                || state.revision.equals(p.getString("used", ""))) return state.withStatus("stale");
        return state;
    }

    private static void render(Context app, WidgetState state) {
        for (int id : ids(app)) {
            try {
                AppWidgetManager.getInstance(app).updateAppWidget(id, X8WidgetView.render(app, id, state));
            } catch (RuntimeException hostGone) {
                // A host can discard a widget between querying IDs and rendering.
            }
        }
    }

    private static void save(Context app, WidgetState state) {
        store(app).edit().putString(STATE, state.encode()).putBoolean("tr", state.tr).apply();
    }

    // MainActivity supplies only native, successfully verified status. Rate
    // limit remote rendering while the user is rotating the in-app dial.
    static void observe(Context context, String host, String json) {
        Context app = context.getApplicationContext();
        if (hasWidgets == null) hasWidgets = installed(app, 0);
        if (!hasWidgets || active != null) return;
        X8Link saved = link(app);
        if (!saved.ip.equals(host)) return;
        WidgetState state;
        try {
            state = WidgetState.snapshot(saved, json, LibraryBridge.turkish(),
                    System.currentTimeMillis(), SystemClock.elapsedRealtime());
            if (saved.paired() && preview(app, saved, state.value("output")))
                state = state.withStatus("preview");
        } catch (RuntimeException invalid) {
            state = WidgetState.empty("stale", LibraryBridge.turkish());
        }
        save(app, state);
        if (repaint == null) {
            repaint = () -> {
                repaint = null;
                if (active == null) render(app, cached(app, link(app)));
            };
            MAIN.postDelayed(repaint, 250);
        }
    }

    @Override public void onEnabled(Context context) {
        hasWidgets = true;
    }

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] widgetIds) {
        Context app = context.getApplicationContext();
        if (active != null || !foregroundWrites.isEmpty() || !installed(app, 0)) return;
        hasWidgets = true;
        X8Link saved = link(app);
        WidgetState state = cached(app, saved);
        // The saved reconnect preference also gates background widget reads.
        if (!saved.auto || !saved.paired() || !unlocked(app)) {
            render(app, state);
            return;
        }
        start(app, 0, saved, state, "refresh");
    }

    @Override public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager,
                                                    int widgetId, Bundle options) {
        WidgetState state = cached(context, link(context));
        render(context, active == null ? state : state.withStatus("busy"));
    }

    @Override public void onDisabled(Context context) {
        hasWidgets = false;
        cancelTap();
        store(context).edit().clear().apply();
    }

    @Override public void onReceive(Context context, Intent intent) {
        String name = intent.getAction();
        if (name == null || !name.startsWith(TAP)) {
            super.onReceive(context, intent);
            return;
        }
        String action = name.substring(TAP.length());
        if (!"refresh".equals(action) && !WidgetState.command(action)) return;
        Context app = context.getApplicationContext();
        int id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0);
        if (id <= 0 || active != null || !foregroundWrites.isEmpty() || !installed(app, id)) return;
        X8Link saved = link(app);
        WidgetState state = cached(app, saved);
        if (!saved.paired()) { render(app, state); return; }
        if (!unlocked(app)) { render(app, state.withStatus("locked")); return; }
        if (!state.revision.equals(intent.getStringExtra(REVISION)) || !state.can(action))
            action = "refresh";
        start(app, id, saved, state, action);
    }

    private void start(Context app, int widgetId, X8Link link, WidgetState state, String action) {
        Network network = X8Discovery.active(app);
        if (network == null) {
            WidgetState offline = WidgetState.empty("offline", state.tr);
            save(app, offline);
            render(app, offline);
            return;
        }
        Job job = new Job(app, widgetId, link, state, action, network, goAsync());
        active = job;
        MAIN.postDelayed(job.timeout, TIMEOUT);
        render(app, state.withStatus("busy"));
        WORK.execute(job);
    }

    // Called from the UI thread before any foreground X8 write.
    static void cancelTap() {
        Job job = active;
        if (job != null) job.stop();
    }

    private static final class Job implements Runnable {
        private final Context app;
        private final int id;
        private final X8Link saved;
        private final WidgetState shown;
        private final String action;
        private final Network network;
        private final PendingResult pending;
        private final WidgetCommand command;
        private final long deadline = SystemClock.elapsedRealtime() + TIMEOUT;
        private final Runnable timeout = this::stop;

        Job(Context app, int id, X8Link link, WidgetState state, String action,
            Network network, PendingResult pending) {
            this.app = app;
            this.id = id;
            this.saved = link;
            this.shown = state;
            this.action = action;
            this.network = network;
            this.pending = pending;
            command = new WidgetCommand(link, url -> {
                if (!current()) throw new IOException();
                return (HttpURLConnection) network.openConnection(url, Proxy.NO_PROXY);
            }, this::current, output -> preview(app, link, output),
                    System::currentTimeMillis, SystemClock::elapsedRealtime);
        }

        private boolean current() {
            if (WidgetState.command(action) && InstallSession.active()) return false;
            if (active != this || SystemClock.elapsedRealtime() >= deadline || !unlocked(app)
                    || !network.equals(X8Discovery.active(app))) return false;
            X8Link live = link(app);
            return saved.ip.equals(live.ip) && saved.identity.equals(live.identity) &&
                    (id != 0 || live.auto) && installed(app, id);
        }

        private WidgetState failure() {
            return WidgetState.empty("refresh".equals(action) ? "offline" : "unconfirmed", shown.tr);
        }

        @Override public void run() {
            WidgetState result;
            try {
                // Persist consumption before sending. A killed receiver must
                // not arm the same button twice when Android restarts the app.
                boolean accepted = current() && ("refresh".equals(action)
                        || store(app).edit().putString("used", shown.revision).commit());
                result = accepted ? command.run(shown, action) : failure();
            } catch (RuntimeException unavailable) {
                result = failure();
            }
            final WidgetState next = result;
            MAIN.post(() -> finish(next));
        }

        void stop() {
            if (active != this) return;
            command.cancel();
            CLOSE.execute(command::disconnect);
            finish(failure());
        }

        private void finish(WidgetState result) {
            if (active != this) return;
            MAIN.removeCallbacks(timeout);
            try {
                if (!current()) result = failure();
                if (!installed(app, 0)) return;
                save(app, result);
                render(app, result);
            } finally {
                active = null;
                pending.finish();
            }
        }
    }
}
