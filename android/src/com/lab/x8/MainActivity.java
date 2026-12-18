package com.lab.x8;

import android.annotation.TargetApi;
import android.content.Intent;
import android.content.ClipboardManager;
import android.content.ClipData;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.webkit.JavascriptInterface;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;

/** Single foreground request. A suspended screen can never publish a stale completion on resume. */
public final class MainActivity extends AssetActivity {
    private static final String INITIAL_IP = "";
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final ExecutorService closer = Executors.newSingleThreadExecutor();
    private final Handler ui = new Handler(Looper.getMainLooper());
    private SharedPreferences prefs;
    private volatile boolean foreground;
    private final AtomicInteger session = new AtomicInteger();
    private enum Operation { READ, ENABLE_PEQ, STEP_VOLUME }
    private int lastWriteId;
    private boolean openingLab, loadedDashboard, showUpdates;

    @Override void loaded() {
        loadedDashboard = true;
        openUpdateScreen();
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        showUpdates = UpdateAlerts.OPEN.equals(intent.getAction());
        openUpdateScreen();
    }

    private void openUpdateScreen() {
        if (!showUpdates || !foreground || !loadedDashboard) return;
        showUpdates = false;
        // Fixed, display-only action. Never execute intent data or interrupt a modal.
        page.evaluateJavascript("if (window.x8OpenUpdates) window.x8OpenUpdates()", null);
    }
    volatile boolean writing;
    private X8Client active;
    private Future<?> task;
    private Runnable deadline;
    private Runnable pendingBack;
    private Runnable unregisterBack;
    private UpdatePanel updatePanel;
    private LibraryBridge files;
    private TrackLevel trackLevel;
    private PlaybackMeter meter;

    @Override boolean simulator() { return false; }

    @Override void initialize() {
        showUpdates = UpdateAlerts.OPEN.equals(getIntent().getAction());
        prefs = getSharedPreferences("local", MODE_PRIVATE);
        page.addJavascriptInterface(new Dashboard(), "X8");
        updatePanel = new UpdatePanel(this);
        page.addJavascriptInterface(updatePanel, "AppUpdates");
        files = new LibraryBridge(this);
        page.addJavascriptInterface(files, "X8Files");
        meter = new PlaybackMeter(this);
        page.addJavascriptInterface(meter, "X8Audio");
        trackLevel = new TrackLevel(this);
        page.addJavascriptInterface(trackLevel, "TrackLevel");
        if (Build.VERSION.SDK_INT >= 33) unregisterBack = PlatformBack.register(this);
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        updatePanel.returning();
        files.result(requestCode, resultCode, data);
        trackLevel.result(requestCode, resultCode, data);
        meter.result(requestCode, resultCode, data);
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions,
                                                     int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        updatePanel.returning();
        if (requestCode != UpdateAlerts.PERMISSION) meter.permission(requestCode, grantResults);
    }

    // Isolate the API 33 types so Android 8–12 can load MainActivity.
    @TargetApi(33)
    private static final class PlatformBack {
        static Runnable register(MainActivity activity) {
            OnBackInvokedDispatcher dispatcher = activity.getOnBackInvokedDispatcher();
            OnBackInvokedCallback callback = activity::requestBack;
            dispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, callback);
            return () -> dispatcher.unregisterOnBackInvokedCallback(callback);
        }
    }

    @Override @SuppressWarnings("deprecation")
    public void onBackPressed() {
        requestBack();
    }

    private boolean canGoBack() {
        return foreground && !openingLab && !isFinishing() && !isDestroyed();
    }

    private void requestBack() {
        if (!canGoBack() || pendingBack != null) return;
        // One navigation decision at a time. A paused page cannot later close a
        // resumed screen, even if it replies during a new Back request.
        Runnable timeout = () -> finishBack(false);
        pendingBack = timeout;
        if (page == null) {
            finishBack(false);
            return;
        }
        ui.postDelayed(timeout, 1500);
        try {
            page.evaluateJavascript("typeof window.x8Back==='function' && window.x8Back()===true",
                    answer -> {
                        if (pendingBack == timeout) finishBack("true".equals(answer));
                    });
        } catch (RuntimeException unavailable) {
            finishBack(false);
        }
    }

    @SuppressWarnings("deprecation")
    private void finishBack(boolean consumed) {
        if (pendingBack == null) return;
        ui.removeCallbacks(pendingBack);
        pendingBack = null;
        if (!consumed && canGoBack()) super.onBackPressed();
    }

    public final class Dashboard {
        @JavascriptInterface public String getAddress() {
            String address = prefs.getString("ip", INITIAL_IP);
            return X8Client.privateIp(address) ? address : INITIAL_IP;
        }

        // A local presentation preference. No change to the transport or volume.
        @JavascriptInterface public String getDialUnit() {
            return prefs.getString("dialUnit", "auto");
        }

        @JavascriptInterface public boolean setDialUnit(String unit) {
            if (!"auto".equals(unit) && !"percent".equals(unit) && !"index".equals(unit)) return false;
            prefs.edit().putString("dialUnit", unit).apply();
            return true;
        }

        // Opt-in reuse of one speaker setup. Android stores it alongside the
        // selected host, separately from account credentials and EQ exports.
        @JavascriptInterface public String getSpeakerSetup() {
            return prefs.getString("speakerSetup", "");
        }

        @JavascriptInterface public boolean setSpeakerSetup(String text) {
            if (text == null || text.length() > 1024) return false;
            if (text.isEmpty()) prefs.edit().remove("speakerSetup").apply();
            else prefs.edit().putString("speakerSetup", text).apply();
            return true;
        }

        @JavascriptInterface public boolean saveAddress(String host) {
            if (!X8Client.privateIp(host)) return false;
            stop();
            SharedPreferences.Editor edit = prefs.edit();
            if (!host.equals(prefs.getString("ip", INITIAL_IP))) edit.remove("speakerSetup");
            edit.putString("ip", host).apply();
            return true;
        }

        @JavascriptInterface public void stop() {
            session.incrementAndGet();
            ui.post(MainActivity.this::cancelJob);
        }

        @JavascriptInterface public boolean copyReport(String text) {
            return X8Protocol.safeReport(text) && copy("X8 connection check", text);
        }

        @JavascriptInterface public boolean copyDesign(String text) {
            return X8Protocol.designText(text) && copy("X8 EQ draft", text);
        }

        // Legacy read path for the first 0.11 library migration.
        @JavascriptInterface public String getRecipe(String device) {
            if (!"t5".equals(device) && !"lyd5".equals(device)) return "";
            String text = prefs.getString("draft." + device, "");
            return X8Protocol.recipeFor(device, text) ? text : "";
        }

        private boolean copy(String label, String text) {
            if (!foreground) return false;
            try {
                ClipboardManager manager = getSystemService(ClipboardManager.class);
                if (manager == null) return false;
                manager.setPrimaryClip(ClipData.newPlainText(label, text));
                return true;
            } catch (RuntimeException unavailable) {
                return false;
            }
        }

        @JavascriptInterface public void read(String host, String kind, int id) {
            dispatch(host, kind, id, Operation.READ, null);
        }

        @JavascriptInterface public void enablePeq(String host, int id, String expected) {
            dispatch(host, null, id, Operation.ENABLE_PEQ, expected);
        }

        @JavascriptInterface public void stepVolume(String host, int id, String expected) {
            dispatch(host, null, id, Operation.STEP_VOLUME, expected);
        }

        private void dispatch(String host, String kind, int id, Operation operation, String expected) {
            int token = session.get();
            long expires = SystemClock.elapsedRealtime() + 8000L;
            ui.post(() -> {
                if (page == null) return;
                if (!foreground || openingLab || token != session.get()) reply(id, false, "\"paused\"");
                else if (!getAddress().equals(host)) reply(id, false, "\"invalid_host\"");
                else if (active != null || (operation != Operation.READ && InstallSession.active()))
                    reply(id, false, "\"busy\"");
                else if (operation != Operation.READ && id <= lastWriteId) reply(id, false, "\"changed\"");
                else {
                    if (operation != Operation.READ) lastWriteId = id;
                    begin(host, kind, id, operation, expected, token, expires);
                }
            });
        }

        @JavascriptInterface public void openSimulator() {
            session.incrementAndGet();
            ui.post(() -> {
                if (!foreground || openingLab || page == null) return;
                openingLab = true;
                cancelJob();
                startActivity(new Intent(MainActivity.this, SimulatorActivity.class));
            });
        }
    }

    private void begin(String host, String kind, int id, Operation operation,
                       String expected, int token, long expires) {
        final X8Client job = new X8Client(host, kind);
        active = job;
        writing = operation != Operation.READ;
        deadline = () -> {
            if (job == active) {
                cancelJob();
                reply(id, false, "\"timeout\"");
            }
        };
        ui.postDelayed(deadline, Math.max(0, expires - SystemClock.elapsedRealtime()));
        task = worker.submit(() -> {
            java.util.function.BooleanSupplier current = () -> foreground && session.get() == token
                    && SystemClock.elapsedRealtime() < expires;
            final X8Client.Result result;
            switch (operation) {
                case READ: result = job.read(); break;
                case ENABLE_PEQ: result = job.enablePeq(expected, current); break;
                case STEP_VOLUME: result = job.stepVolume(expected, current); break;
                default: throw new AssertionError();
            }
            ui.post(() -> {
                if (job != active || !foreground || page == null || session.get() != token) return;
                ui.removeCallbacks(deadline);
                writing = false;
                active = null;
                task = null;
                if (SystemClock.elapsedRealtime() >= expires) reply(id, false, "\"timeout\"");
                else reply(id, result.ok, result.json);
            });
        });
    }

    private void reply(int id, boolean ok, String safeJson) {
        page.evaluateJavascript("if(window.x8Reply)window.x8Reply(" + id + "," + ok + "," + safeJson + ");", null);
    }

    private void cancelJob() {
        X8Client old = active;
        if (old == null) return;
        writing = false;
        active = null;
        ui.removeCallbacks(deadline);
        old.cancel();
        task.cancel(true);
        task = null;
        closer.execute(old::disconnect);
    }

    @Override protected void onResume() {
        super.onResume();
        if (openingLab) updatePanel.returning();
        openingLab = false;
        foreground = true;
        updatePanel.resume();
        openUpdateScreen();
        page.evaluateJavascript("if(window.x8Lifecycle)window.x8Lifecycle(true);", null);
        files.resume();
        trackLevel.resume();
        meter.resume();
    }

    @Override protected void onPause() {
        foreground = false;
        session.incrementAndGet();
        cancelJob();
        meter.pause();
        trackLevel.pause();
        files.pause();
        updatePanel.pause();
        finishBack(true);
        page.evaluateJavascript("if(window.x8Lifecycle)window.x8Lifecycle(false);", null);
        super.onPause();
    }

    @Override protected void onStop() {
        updatePanel.stopped();
        super.onStop();
    }

    @Override void closing() {
        foreground = false;
        finishBack(true);
        if (unregisterBack != null) unregisterBack.run();
        cancelJob();
        meter.close();
        page.removeJavascriptInterface("X8Audio");
        trackLevel.close();
        page.removeJavascriptInterface("TrackLevel");
        files.close();
        page.removeJavascriptInterface("X8Files");
        updatePanel.close();
        page.removeJavascriptInterface("AppUpdates");
        page.removeJavascriptInterface("X8");
        worker.shutdownNow();
        closer.shutdown();
    }
}
