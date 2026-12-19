package com.lab.x8;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.Network;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import com.lab.x8.X8DiscoveryRules.Route;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.BooleanSupplier;

/** User-opened, volume-only controller. Never wakes the phone or dismisses the keyguard. */
public final class LockDialActivity extends AssetActivity {
    static final String TICKET = "com.lab.x8.DIAL_TICKET";
    static final String USUAL = "com.lab.x8.DIAL_USUAL";
    static final String NETWORK = "com.lab.x8.DIAL_NETWORK";
    static final String VPN = "com.lab.x8.DIAL_VPN";
    private Route<Network> linkedRoute;
    private int usual = -1;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final ExecutorService closer = Executors.newSingleThreadExecutor();
    private final AtomicInteger generation = new AtomicInteger();
    private PowerManager power;
    private LockDialSession grant;
    private boolean loaded, resumed, listening;
    private volatile boolean active;
    private X8Client current;
    private Future<?> task;
    private Runnable deadline;
    private static long now() { return SystemClock.elapsedRealtime(); }

    private final BroadcastReceiver screen = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            if (Intent.ACTION_SCREEN_OFF.equals(intent.getAction())) suspend();
            else if (Intent.ACTION_SCREEN_ON.equals(intent.getAction())) sync();
        }
    };

    @Override boolean simulator() { return false; }
    @Override String pageName() { return "lock.html"; }

    @Override @SuppressWarnings("deprecation") void initialize() {
        power = getSystemService(PowerManager.class);
        grant = LockDialSession.claim(getIntent().getStringExtra(TICKET), now());
        Network network = getIntent().getParcelableExtra(NETWORK);
        if (grant == null || network == null || power == null || InstallSession.active()) {
            end();
            return;
        }
        linkedRoute = new Route<>(network, getIntent().getBooleanExtra(VPN, false));
        getIntent().removeExtra(NETWORK);
        getIntent().removeExtra(VPN);
        getIntent().removeExtra(TICKET);
        usual = getIntent().getIntExtra(USUAL, -1);
        getIntent().removeExtra(USUAL);
        if (Build.VERSION.SDK_INT >= 27) setShowWhenLocked(true);
        else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED);
        page.setFilterTouchesWhenObscured(true);
        page.addJavascriptInterface(new Dial(), "LockDial");
        IntentFilter filter = new IntentFilter(Intent.ACTION_SCREEN_OFF);
        filter.addAction(Intent.ACTION_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(screen, filter, Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(screen, filter);
        listening = true;
        ui.postDelayed(this::end, grant.seconds(now()) * 1000L);
    }

    @Override void loaded() { loaded = true; sync(); }

    @Override protected void onResume() {
        super.onResume();
        resumed = true;
        sync();
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) sync(); else suspend();
    }

    private void sync() {
        if (isFinishing() || isDestroyed() || grant == null) return;
        if (grant.seconds(now()) == 0 || InstallSession.active()) {
            end();
            return;
        }
        if (!loaded || !resumed || !hasWindowFocus() || !power.isInteractive()) {
            suspend();
            return;
        }
        if (active) return;
        grant.live.clear();
        generation.incrementAndGet();
        active = true;
        page.evaluateJavascript("if(window.x8Lifecycle)window.x8Lifecycle(true);", null);
    }

    private void suspend() {
        if (!active) return;
        active = false;
        generation.incrementAndGet();
        cancelJob();
        grant.live.clear();
        page.evaluateJavascript("if(window.x8Lifecycle)window.x8Lifecycle(false);", null);
    }

    @Override protected void onPause() {
        resumed = false;
        suspend();
        super.onPause();
    }

    @Override protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        end();
    }

    private void end() {
        suspend();
        if (grant != null) grant.end();
        finish();
    }

    @Override void closing() {
        suspend();
        if (grant != null) grant.end();
        if (listening) unregisterReceiver(screen);
        ui.removeCallbacksAndMessages(null);
        page.removeJavascriptInterface("LockDial");
        worker.shutdownNow();
        closer.shutdown();
    }

    private boolean current(int token) {
        return active && generation.get() == token && grant.seconds(now()) > 0
                && power.isInteractive() && !InstallSession.active();
    }

    public final class Dial {
        @JavascriptInterface public boolean turkish() { return LibraryBridge.turkish(); }
        @JavascriptInterface public int getUsual() { return active && grant.seconds(now()) > 0 ? usual : -1; }
        @JavascriptInterface public int remainingSeconds() { return grant.seconds(now()); }
        @JavascriptInterface public void close() {
            generation.incrementAndGet();
            ui.post(LockDialActivity.this::end);
        }
        @JavascriptInterface public void stop() {
            generation.incrementAndGet();
            ui.post(LockDialActivity.this::cancelJob);
        }
        @JavascriptInterface public void read(String kind, int id) {
            dispatch(kind, id, false, null);
        }
        @JavascriptInterface public void stepVolume(int id, String expected) {
            dispatch(null, id, true, expected);
        }

        private void dispatch(String kind, int id, boolean step, String expected) {
            int token = generation.get();
            long expires = now() + 8000L;
            ui.post(() -> {
                if (!current(token) || page == null || isFinishing()) return;
                if (current != null) reply(id, X8Client.Result.failure("busy"));
                else if (!step && !LockDialSession.readable(kind))
                    reply(id, X8Client.Result.failure("unsupported"));
                else if (now() >= expires || (step && !grant.acceptStep(id, expected, now())))
                    reply(id, X8Client.Result.failure("changed"));
                else begin(kind, id, step, expected, token, expires);
            });
        }
    }

    private void begin(String kind, int id, boolean step, String expected, int token, long expires) {
        String pin = getSharedPreferences("local", MODE_PRIVATE).getString("x8Identity", "");
        final Route<Network> route = X8Discovery.route(this, linkedRoute.vpn);
        boolean pinnedRead = !step && "state".equals(kind) && X8Identity.valid(pin);
        if (route == null || !route.canFollow(linkedRoute, pinnedRead)) {
            grant.live.clear();
            reply(id, X8Client.Result.failure("offline"));
            return;
        }
        X8Client job = X8Discovery.client(this, route, grant.host, kind).pin(pin);
        if (step) X8WidgetProvider.writing(job);
        current = job;
        deadline = () -> {
            if (job != current) return;
            cancelJob();
            grant.live.clear();
            if (current(token)) reply(id, X8Client.Result.failure("timeout"));
        };
        ui.postDelayed(deadline, Math.max(0L, expires - now()));
        task = worker.submit(() -> {
            BooleanSupplier eligible = () -> current(token) && now() < expires;
            if (!eligible.getAsBoolean()) return;
            X8Client.Result result = step ? job.stepVolume(expected, eligible) : job.read();
            ui.post(() -> {
                if (job != current || !current(token) || page == null || isFinishing()) return;
                ui.removeCallbacks(deadline);
                X8WidgetProvider.finished(job);
                current = null;
                task = null;
                long at = now();
                if (!result.ok || at >= expires) {
                    grant.live.clear();
                    reply(id, at >= expires ? X8Client.Result.failure("timeout") : result);
                } else if (!X8Discovery.current(this, route)) {
                    grant.live.clear();
                    reply(id, X8Client.Result.failure("offline"));
                } else if ("counter".equals(kind)) {
                    grant.live.counter(result.json, at);
                    reply(id, result);
                } else {
                    String safe = grant.state(result.json, at);
                    if (safe != null) {
                        linkedRoute = route;
                        X8WidgetProvider.observe(LockDialActivity.this, grant.host, result.json);
                    }
                    if (grant.seconds(at) == 0) end();
                    else reply(id, safe == null ? X8Client.Result.failure("changed")
                            : new X8Client.Result(true, safe));
                }
            });
        });
    }

    private void reply(int id, X8Client.Result result) {
        page.evaluateJavascript("if(window.x8Reply)window.x8Reply(" + id + "," + result.ok + ","
                + result.json + ");", null);
    }

    private void cancelJob() {
        X8Client job = current;
        if (job == null) return;
        X8WidgetProvider.finished(job);
        current = null;
        ui.removeCallbacks(deadline);
        job.cancel();
        task.cancel(true);
        task = null;
        closer.execute(job::disconnect);
    }
}
