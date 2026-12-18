package com.lab.x8;

import android.content.Intent;
import android.content.ClipboardManager;
import android.content.ClipData;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

/** Single foreground request. A suspended screen can never publish a stale completion on resume. */
public final class MainActivity extends AssetActivity {
    private static final String INITIAL_IP = "";
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final ExecutorService closer = Executors.newSingleThreadExecutor();
    private final Handler ui = new Handler(Looper.getMainLooper());
    private SharedPreferences prefs;
    private volatile boolean foreground;
    private boolean openingLab;
    private X8Client active;
    private Future<?> task;
    private Runnable deadline;

    @Override boolean simulator() { return false; }

    @Override void initialize() {
        prefs = getSharedPreferences("local", MODE_PRIVATE);
        page.addJavascriptInterface(new Dashboard(), "X8");
    }

    public final class Dashboard {
        @JavascriptInterface public String getAddress() {
            String address = prefs.getString("ip", INITIAL_IP);
            return X8Client.privateIp(address) ? address : INITIAL_IP;
        }

        @JavascriptInterface public boolean saveAddress(String host) {
            if (!X8Client.privateIp(host)) return false;
            prefs.edit().putString("ip", host).apply();
            stop();
            return true;
        }

        @JavascriptInterface public void stop() {
            ui.post(MainActivity.this::cancelRead);
        }

        @JavascriptInterface public boolean copyReport(String text) {
            return X8Protocol.safeReport(text) && copy("X8 connection check", text);
        }

        @JavascriptInterface public boolean copyDesign(String text) {
            return X8Protocol.designText(text) && copy("X8 EQ draft", text);
        }

        @JavascriptInterface public boolean saveRecipe(String device, String text) {
            if (!foreground || !X8Protocol.recipeFor(device, text)) return false;
            return prefs.edit().putString("draft." + device, text).commit();
        }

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
            ui.post(() -> {
                if (page == null) return;
                if (!foreground || openingLab) reply(id, false, "\"paused\"");
                else if (!getAddress().equals(host)) reply(id, false, "\"invalid_host\"");
                else if (active != null) reply(id, false, "\"busy\"");
                else begin(host, kind, id);
            });
        }

        @JavascriptInterface public void openSimulator() {
            ui.post(() -> {
                if (!foreground || openingLab || page == null) return;
                openingLab = true;
                cancelRead();
                startActivity(new Intent(MainActivity.this, SimulatorActivity.class));
            });
        }
    }

    private void begin(String host, String kind, int id) {
        final X8Client job = new X8Client(host, kind);
        active = job;
        deadline = () -> {
            if (job == active) {
                cancelRead();
                reply(id, false, "\"timeout\"");
            }
        };
        ui.postDelayed(deadline, 8000);
        task = worker.submit(() -> {
            X8Client.Result result = job.read();
            ui.post(() -> {
                if (job != active || !foreground || page == null) return;
                ui.removeCallbacks(deadline);
                active = null;
                task = null;
                reply(id, result.ok, result.json);
            });
        });
    }

    private void reply(int id, boolean ok, String safeJson) {
        page.evaluateJavascript("if(window.x8Reply)window.x8Reply(" + id + "," + ok + "," + safeJson + ");", null);
    }

    private void cancelRead() {
        X8Client old = active;
        if (old == null) return;
        active = null;
        ui.removeCallbacks(deadline);
        old.cancel();
        task.cancel(true);
        task = null;
        closer.execute(old::disconnect);
    }

    @Override protected void onResume() {
        super.onResume();
        openingLab = false;
        foreground = true;
        page.evaluateJavascript("if(window.x8Lifecycle)window.x8Lifecycle(true);", null);
    }

    @Override protected void onPause() {
        foreground = false;
        cancelRead();
        page.evaluateJavascript("if(window.x8Lifecycle)window.x8Lifecycle(false);", null);
        super.onPause();
    }

    @Override void closing() {
        foreground = false;
        cancelRead();
        page.removeJavascriptInterface("X8");
        worker.shutdownNow();
        closer.shutdown();
    }
}
