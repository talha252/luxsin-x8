package com.lab.x8;

import android.annotation.TargetApi;
import android.app.AlertDialog;
import android.app.KeyguardManager;
import android.content.Intent;
import android.content.ClipboardManager;
import android.content.ClipData;
import android.content.SharedPreferences;
import android.net.Uri;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import com.lab.x8.X8DiscoveryRules.Route;
import java.util.Map;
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
    private enum Operation { LINK, READ, ENABLE_PEQ, SELECT_PEQ, STEP_VOLUME, CHANGE_CONTROL, LIVE_EQ, DEVICE_TOOL }
    private X8Finder finder;
    private X8Link.Review review;
    private String linkedHost = "";
    private Route<Network> linkedRoute;
    private PeqVault vault;
    private volatile String lastBank;
    private volatile int bankOutput = -1;
    private volatile int focusLosses;
    private int lastWriteId;
    private boolean openingChild, loadedDashboard, showUpdates, showDial;
    private final LockDialSession.Observation observed = new LockDialSession.Observation();
    private volatile VolumeTiming volumeTiming = new VolumeTiming();
    private AlertDialog dialConsent;

    @Override void loaded() {
        loadedDashboard = true;
        openRequestedScreen();
        if (foreground) page.evaluateJavascript("if(window.x8StartLink)window.x8StartLink()", null);
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        showUpdates = UpdateAlerts.OPEN.equals(intent.getAction());
        showDial = X8WidgetProvider.OPEN_DIAL.equals(intent.getAction());
        openRequestedScreen();
    }

    private void openRequestedScreen() {
        if (!foreground || !loadedDashboard) return;
        if (showDial) {
            showDial = false;
            page.evaluateJavascript("if (window.x8WidgetDial) window.x8WidgetDial()", null);
        }
        if (!showUpdates) return;
        showUpdates = false;
        // Fixed, display-only action. Never execute intent data or interrupt a modal.
        page.evaluateJavascript("if (window.x8OpenUpdates) window.x8OpenUpdates()", null);
    }
    volatile boolean writing;
    private X8Client active;
    private Future<?> task;
    private Runnable deadline;
    private ConnectivityManager.NetworkCallback networkWatch;
    private Runnable pendingBack;
    private Runnable unregisterBack;
    private UpdatePanel updatePanel;
    private LibraryBridge files;
    private TrackLevel trackLevel;
    private PlaybackMeter meter;
    private MicMeter mic;

    @Override boolean simulator() { return false; }

    @Override void initialize() {
        showUpdates = UpdateAlerts.OPEN.equals(getIntent().getAction());
        showDial = X8WidgetProvider.OPEN_DIAL.equals(getIntent().getAction());
        prefs = getSharedPreferences("local", MODE_PRIVATE);
        vault = new PeqVault(getFilesDir());
        finder = new X8Finder(this);
        page.addJavascriptInterface(new Dashboard(), "X8");
        updatePanel = new UpdatePanel(this);
        page.addJavascriptInterface(updatePanel, "AppUpdates");
        files = new LibraryBridge(this);
        page.addJavascriptInterface(files, "X8Files");
        meter = new PlaybackMeter(this);
        page.addJavascriptInterface(meter, "X8Audio");
        mic = new MicMeter(this, meter);
        meter.setMic(mic);
        page.addJavascriptInterface(mic, "X8Mic");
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
        if (requestCode != UpdateAlerts.PERMISSION) {
            meter.permission(requestCode, grantResults);
            mic.permission(requestCode, grantResults);
        }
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
        return foreground && !openingChild && !isFinishing() && !isDestroyed();
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        // Losing focus even briefly invalidates a selection or control change.
        if (!focused) ++focusLosses;
    }

    private boolean unlocked() {
        try {
            KeyguardManager keyguard = getSystemService(KeyguardManager.class);
            PowerManager power = getSystemService(PowerManager.class);
            return keyguard != null && !keyguard.isKeyguardLocked() && !keyguard.isDeviceLocked()
                    && power != null && power.isInteractive();
        } catch (RuntimeException unavailable) { return false; }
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

    private X8Link saved() {
        return new X8Link(prefs.getString("ip", INITIAL_IP), prefs.getString("x8Identity", ""),
                prefs.getBoolean("x8Verified", false), prefs.getBoolean("x8Auto", true));
    }

    // The first upgrade can retain the old app's IP-keyed EQ archive. Only
    // its bound identity gets the alias, even if DHCP reuses that address.
    private String archiveKey() {
        X8Link link = saved();
        if (!link.paired()) return link.ip;
        return prefs.getString("eqAlias." + link.identity, link.identity);
    }

    private boolean localTransport() {
        return X8Discovery.active(this) != null;
    }

    // Only called for a valid, current syncData reply on the foreground UI thread.
    private String acceptLink(String host, String pin, String mode, long now) {
        X8Link old = saved();
        String error = old.check(host, pin, mode, review, now);
        review = "different".equals(error) ? new X8Link.Review(host, pin, now) : null;
        if (!error.isEmpty()) return error;
        SharedPreferences.Editor edit = prefs.edit();
        if (!old.verified && old.ip.equals(host) && !pin.isEmpty())
            edit.putString("eqAlias." + pin, host);
        if (!old.ip.isEmpty() && !old.same(host, pin)) {
            volumeTiming = new VolumeTiming();
            edit.remove("speakerSetup").remove("listeningProfile").remove("seatReference");
            for (String key : prefs.getAll().keySet())
                if (key.startsWith("usual.")) edit.remove(key);
        }
        // One atomic preference update. Failed probes never touch this record.
        edit.putString("ip", host).putBoolean("x8Verified", true).putString("x8Identity", pin).apply();
        linkedHost = host;
        lastBank = null;
        bankOutput = -1;
        return "";
    }

    public final class Dashboard {
        @JavascriptInterface public String getAddress() {
            String address = prefs.getString("ip", INITIAL_IP);
            return X8Client.privateIp(address) ? address : INITIAL_IP;
        }

        // A local presentation preference. No change to the transport or volume.
        @JavascriptInterface public String getDialUnit() {
            // Upgrade existing percentage users to the X8 scale once. An explicit
            // selection after the upgrade still persists across restarts.
            return prefs.getString("dialUnitDb", "auto");
        }

        @JavascriptInterface public String getVolumeTiming() {
            return volumeTiming.snapshot();
        }

        @JavascriptInterface public boolean setDialUnit(String unit) {
            if (!"auto".equals(unit) && !"percent".equals(unit) && !"index".equals(unit)) return false;
            prefs.edit().putString("dialUnitDb", unit).apply();
            return true;
        }

        // Display markers only. Keys contain version/input/output/gain/direct mode.
        // Switching to another unit discards these markers and the speaker setup.
        private boolean knownRoute(String key) {
            return key != null && key.length() <= 26
                    && key.matches("[0-9]{1,10}/[0-5]/[0-3]/[0-3-]/[0-2-]");
        }

        @JavascriptInterface public int getUsual(String key) {
            return knownRoute(key) ? prefs.getInt("usual." + key, -1) : -1;
        }

        @JavascriptInterface public boolean setUsual(String key, int volume) {
            if (!foreground || writing || !knownRoute(key) || volume < -1 || volume > 200)
                return false;
            SharedPreferences.Editor edit = prefs.edit();
            if (volume < 0) edit.remove("usual." + key);
            else edit.putInt("usual." + key, volume);
            edit.apply();
            return true;
        }

        // Pass only the mark for the native-verified route, never the preference store.
        private int usualFor(String expected) {
            Map<?,?> a = (Map<?,?>) Json.parse(expected);
            return getUsual(a.get("version") + "/" + a.get("input") + "/" + a.get("output")
                    + "/" + (a.containsKey("dacGain") ? a.get("dacGain") : "-")
                    + "/" + (a.containsKey("dacVolumeDirect") ? a.get("dacVolumeDirect") : "-"));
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

        // Visualizer look only: theme, palette and display parameters. The page
        // validates every field on load, so this stores an opaque bounded string.
        @JavascriptInterface public String getVisualStyle() {
            return prefs.getString("visualStyle", "");
        }

        @JavascriptInterface public boolean setVisualStyle(String json) {
            if (json == null || json.length() > 2048) return false;
            prefs.edit().putString("visualStyle", json).apply();
            return true;
        }

        // Never use caller-provided names to read connection or update preferences.
        private final SharedPreferences studio = getSharedPreferences("studio", MODE_PRIVATE);

        @JavascriptInterface public String getStudio(String name) {
            String key = StudioStore.key(name, saved());
            return key == null ? "" : studio.getString(key, "");
        }

        @JavascriptInterface public boolean setStudio(String name, String json) {
            if (!foreground || !StudioStore.fits(json)) return false;
            String key = StudioStore.key(name, saved());
            if (key == null) return false;
            if (json.isEmpty()) studio.edit().remove(key).apply();
            else studio.edit().putString(key, json).apply();
            return true;
        }

        @JavascriptInterface public String getStudioStyle() {
            return studio.getString("style", "");
        }

        @JavascriptInterface public boolean setStudioStyle(String json) {
            if (json == null || json.length() > 2048) return false;
            studio.edit().putString("style", json).apply();
            return true;
        }

        // Message-free note of the last crash or renderer loss, for the read-only check report.
        @JavascriptInterface public String lastProblem() {
            return getSharedPreferences("local", MODE_PRIVATE).getString("lastProblem", "");
        }

        @JavascriptInterface public String getListeningProfile() {
            return prefs.getString("listeningProfile", "");
        }

        @JavascriptInterface public boolean setListeningProfile(String json) {
            if (!foreground || !saved().paired() || !DialReading.validProfile(json)) return false;
            prefs.edit().putString("listeningProfile", json).apply();
            ui.post(() -> X8WidgetProvider.preferencesChanged(MainActivity.this));
            return true;
        }

        @JavascriptInterface public String getSeatReference() {
            return prefs.getString("seatReference", "");
        }

        @JavascriptInterface public boolean setSeatReference(String json) {
            if (!foreground || json == null) return false;
            if (json.isEmpty()) prefs.edit().remove("seatReference").apply();
            else if (saved().paired() && DialReading.validSeat(json))
                prefs.edit().putString("seatReference", json).apply();
            else return false;
            return true;
        }

        @JavascriptInterface public String savedLink() { return saved().summary(); }

        @JavascriptInterface public boolean setAutoConnect(boolean enabled) {
            if (!foreground || !saved().paired()) return false;
            prefs.edit().putBoolean("x8Auto", enabled).apply();
            return true;
        }

        @JavascriptInterface public void connectAddress(String host, int id, String mode) {
            dispatch(host, "state", id, Operation.LINK, mode);
        }

        @JavascriptInterface public void findX8(int id) {
            final int token = session.get();
            ui.post(() -> {
                if (page == null || token != session.get() || !foreground || openingChild) return;
                if (active != null || !loadedDashboard || !localTransport()) {
                    page.evaluateJavascript("if(window.x8Found)window.x8Found(" + id + ",[], 'network')", null);
                    return;
                }
                review = null;
                finder.start(saved().identity, (items, code) -> {
                    if (token != session.get() || !foreground || page == null || openingChild) return;
                    page.evaluateJavascript("if(window.x8Found)window.x8Found(" + id + "," + items + ","
                            + Json.encode(code) + ")", null);
                });
            });
        }

        @JavascriptInterface public void stop() {
            session.incrementAndGet();
            ui.post(() -> {
                finder.stop();
                review = null;
                observed.clear();
                cancelJob();
            });
        }

        @JavascriptInterface public boolean copyReport(String text) {
            return CrashNote.validReport(text, lastProblem()) && copy("X8 connection check", text);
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

        @JavascriptInterface public void selectPeq(String host, int id, String expected) {
            dispatch(host, null, id, Operation.SELECT_PEQ, expected);
        }

        @JavascriptInterface public void changeControl(String host, int id, String expected) {
            dispatch(host, "control", id, Operation.CHANGE_CONTROL, expected);
        }

        @JavascriptInterface public void deviceTool(String host, int id, String expected) {
            dispatch(host, "utility", id, Operation.DEVICE_TOOL, expected);
        }

        @JavascriptInterface public void liveEq(String host, int id, String expected) {
            dispatch(host, "liveEq", id, Operation.LIVE_EQ, expected);
        }

        @JavascriptInterface public boolean previewPending(int output) {
            return prefs.getBoolean(previewKey(archiveKey(), output), false);
        }

        @JavascriptInterface public String eqBackup(int output, boolean manual) {
            return foreground ? vault.load(archiveKey(), output, manual) : "";
        }

        @JavascriptInterface public boolean saveEqBackup(int output, String bankJson) {
            // Only native readbacks may enter the archive. A page cannot insert
            // arbitrary filter shapes and later submit them as a recovered preset.
            String host = archiveKey(), bank = lastBank;
            if (!foreground || writing || output != bankOutput || bank == null
                    || bankJson == null || bankJson.length() > 750000) return false;
            try {
                return X8Protocol.sanitize("peq", bank, true).equals(X8Protocol.sanitize("peq", bankJson, true))
                        && vault.save(host, output, true, bank);
            } catch (RuntimeException invalid) {
                return false;
            }
        }

        @JavascriptInterface public void stepVolume(String host, int id, String expected) {
            dispatch(host, null, id, Operation.STEP_VOLUME, expected);
        }

        // Open only the verified device home page. No caller-supplied URL, filter or query.
        @JavascriptInterface public void openEqEditor(int expectedOutput) {
            int token = session.get();
            ui.post(() -> {
                if (!canGoBack() || !hasWindowFocus() || !loadedDashboard || !unlocked()) return;
                String host = getAddress();
                if (token == session.get() && !writing && !InstallSession.active() && dialConsent == null
                        && observed.canOpenEditor(host, expectedOutput, SystemClock.elapsedRealtime())) {
                    try {
                        openingChild = true;
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("http://" + host + "/"))
                                .addCategory(Intent.CATEGORY_BROWSABLE));
                        return;
                    } catch (RuntimeException unavailable) {
                        openingChild = false;
                    }
                }
                Toast.makeText(MainActivity.this, LibraryBridge.turkish()
                        ? "X8 sayfası açılamadı. Çıkışı, bağlantıyı ve tarayıcıyı kontrol et."
                        : "Couldn’t open the X8. Check the output, connection and browser.",
                        Toast.LENGTH_SHORT).show();
            });
        }

        @JavascriptInterface public void openLockDial(String expected) {
            int token = session.get();
            ui.post(() -> {
                if (dialConsent != null || !hasWindowFocus() || token != session.get()) return;
                String host = getAddress();
                if (!canOfferDial(host, expected, token)) return;
                boolean tr = LibraryBridge.turkish();
                dialConsent = new AlertDialog.Builder(MainActivity.this)
                        .setTitle(tr ? "Kilit ekranında ses düğmesi" : "Lock-screen volume dial")
                        .setMessage(tr
                            ? "30 dakika boyunca telefon kilitliyken bile telefonu eline alan herkes X8’in sesini değiştirebilir. Düğmeyi kapattığında erişim sona erer."
                            : "For 30 minutes, anyone holding your phone can adjust X8 volume even when the phone is locked. Close the dial to end access sooner.")
                        .setNegativeButton(tr ? "İptal" : "Cancel", null)
                        .setPositiveButton(tr ? "Düğmeyi aç" : "Open dial", (dialog, which) -> {
                            if (!canOfferDial(host, expected, token)) return;
                            LockDialSession grant = LockDialSession.offer(host, observed, expected,
                                    SystemClock.elapsedRealtime());
                            if (grant == null) return;
                            openingChild = true;
                            session.incrementAndGet();
                            cancelJob();
                            try {
                                startActivity(new Intent(MainActivity.this, LockDialActivity.class)
                                        .putExtra(LockDialActivity.NETWORK, linkedRoute.network)
                                        .putExtra(LockDialActivity.VPN, linkedRoute.vpn)
                                        .putExtra(LockDialActivity.USUAL, usualFor(expected))
                                        .putExtra(LockDialActivity.TICKET, grant.ticket));
                                ui.postDelayed(grant::expireInvitation, 10_000);
                            } catch (RuntimeException unavailable) {
                                grant.end();
                                openingChild = false;
                                dialUnavailable();
                            }
                        }).create();
                dialConsent.setOnDismissListener(d -> { if (d == dialConsent) dialConsent = null; });
                dialConsent.show();
                dialConsent.getButton(AlertDialog.BUTTON_POSITIVE).setFilterTouchesWhenObscured(true);
            });
        }

        private boolean canOfferDial(String host, String expected, int token) {
            if (!canGoBack() || !loadedDashboard || !unlocked()) return false;
            long now = SystemClock.elapsedRealtime();
            if (token == session.get() && !writing && !InstallSession.active()
                    && observed.forHost(host, now) && host.equals(getAddress())
                    && observed.matches(expected, now) && X8Discovery.current(MainActivity.this, linkedRoute)) return true;
            dialUnavailable();
            return false;
        }

        private void dialUnavailable() {
            Toast.makeText(MainActivity.this, LibraryBridge.turkish()
                    ? "X8 bağlantısını ve çıkışı kontrol edip yeniden dene."
                    : "Check the X8 connection and output, then try again.", Toast.LENGTH_SHORT).show();
        }

        private void dispatch(String host, String kind, int id, Operation operation, String expected) {
            int token = session.get();
            int focusToken = focusLosses;
            long expires = SystemClock.elapsedRealtime() + 8000L;
            ui.post(() -> {
                if (page == null) return;
                if (!foreground || openingChild || token != session.get()) reply(id, false, "\"paused\"");
                else if ((operation == Operation.SELECT_PEQ || operation == Operation.ENABLE_PEQ
                        || operation == Operation.CHANGE_CONTROL
                        || operation == Operation.DEVICE_TOOL || "bluetooth".equals(kind)
                        || operation == Operation.LIVE_EQ)
                        && (!loadedDashboard || !hasWindowFocus()
                        || focusToken != focusLosses || dialConsent != null || !unlocked()))
                    reply(id, false, "\"paused\"");
                else if (operation == Operation.LINK && (!X8Client.privateIp(host)
                        || !("saved".equals(expected) || "manual".equals(expected) || "replace".equals(expected))))
                    reply(id, false, "\"invalid_host\"");
                else if (operation == Operation.LINK && "saved".equals(expected)
                        && (!saved().paired() || !saved().auto || !localTransport()))
                    reply(id, false, "\"offline\"");
                else if (operation != Operation.LINK && (!getAddress().equals(host) || !linkedHost.equals(host)))
                    reply(id, false, "\"invalid_host\"");
                else if (active != null || (operation != Operation.READ && InstallSession.active()))
                    reply(id, false, "\"busy\"");
                else if (operation != Operation.READ && id <= lastWriteId) reply(id, false, "\"changed\"");
                else {
                    if (operation == Operation.LINK) {
                        finder.stop();
                        linkedHost = "";
                        linkedRoute = null;
                        observed.clear();
                        if (!"replace".equals(expected)) review = null;
                    } else if (operation != Operation.READ) lastWriteId = id;
                    begin(host, kind, id, operation, expected, token, expires);
                }
            });
        }

        @JavascriptInterface public void openSimulator() {
            session.incrementAndGet();
            ui.post(() -> {
                if (!foreground || openingChild || page == null) return;
                openingChild = true;
                finder.stop();
                cancelJob();
                startActivity(new Intent(MainActivity.this, SimulatorActivity.class));
            });
        }
    }

    private static String previewKey(String host, int output) {
        return "preview." + host + "." + output;
    }

    // A temporary curve has no readback. Remember a possible audition across
    // process death, and never infer a restoration from an ordinary poll.
    private X8Client.Result applyEq(X8Client job, String host, String expected,
                                    java.util.function.BooleanSupplier current) {
        try {
            // Parse this bounded intent once for both the vault and the wire plan.
            Map<?,?> request = PeqLive.parseRequest(expected);
            Map<?,?> state = (Map<?,?>) request.get("state");
            int output = ((Number) state.get("output")).intValue();
            String op = (String) request.get("op");
            String key = previewKey(host, output);
            boolean temporary = "audition".equals(op) || "restore".equals(op);
            if (!temporary && prefs.getBoolean(key, false)) return X8Client.Result.failure("changed");
            X8Client.Result result = job.liveEqParsed(() -> request, current, () -> {
                if ("audition".equals(op)) return prefs.edit().putBoolean(key, true).commit();
                if (temporary || "select".equals(op)) return true;
                return vault.save(host, output, false, Json.encode(request.get("bank")));
            }, () -> new String[]{vault.load(host, output, true), vault.load(host, output, false)},
                    System::nanoTime);
            if (result.ok && "restore".equals(op)) prefs.edit().remove(key).commit();
            return result;
        } catch (RuntimeException invalid) {
            return X8Client.Result.failure("invalid_data");
        }
    }

    private void begin(String host, String kind, int id, Operation operation,
                       String expected, int token, long expires) {
        final boolean linking = operation == Operation.LINK;
        final boolean automatic = linking && "saved".equals(expected);
        final X8Link link = saved();
        final boolean allowVpn = linking ? !automatic : linkedRoute != null && linkedRoute.vpn;
        final Route<Network> route = X8Discovery.route(this, allowVpn);
        final boolean pinnedRead = operation == Operation.READ && "state".equals(kind) && link.paired();
        if (route == null || (!linking && !route.canFollow(linkedRoute, pinnedRead))) {
            observed.clear();
            reply(id, false, "\"offline\"");
            return;
        }
        final X8Client job = X8Discovery.client(this, route, host, kind)
                .pin(linking && !automatic ? "" : link.identity);
        // A host change replaces the window, so no prior job can contribute
        // a late sample to the newly selected X8.
        final VolumeTiming timings = volumeTiming;
        active = job;
        writing = operation != Operation.READ && !linking;
        if (writing) {
            X8WidgetProvider.writing(job);
            observed.clear();
            lastBank = null;
        }
        deadline = () -> {
            if (job == active) {
                observed.clear();
                cancelJob();
                reply(id, false, "\"timeout\"", job);
            }
        };
        ui.postDelayed(deadline, Math.max(0, expires - SystemClock.elapsedRealtime()));
        final int focusToken = focusLosses;
        task = worker.submit(() -> {
            java.util.function.BooleanSupplier current = () -> foreground && session.get() == token
                    && SystemClock.elapsedRealtime() < expires;
            X8Client.Result outcome;
            // An unexpected fault must not leave the screen waiting for the 8 s
            // deadline. Report it at once as unconfirmed and keep a private note.
            try {
                switch (operation) {
                    case LINK:
                    case READ: outcome = job.read(); break;
                    case ENABLE_PEQ:
                        outcome = job.enablePeq(expected, () -> current.getAsBoolean()
                                && focusToken == focusLosses && unlocked());
                        break;
                    case SELECT_PEQ:
                        outcome = job.selectPeq(expected, () -> current.getAsBoolean()
                                && focusToken == focusLosses && unlocked());
                        break;
                    case CHANGE_CONTROL:
                        outcome = job.changeControl(expected, () -> current.getAsBoolean()
                                && focusToken == focusLosses && unlocked());
                        break;
                    case DEVICE_TOOL:
                        outcome = job.deviceTool(expected, () -> current.getAsBoolean()
                                && focusToken == focusLosses && unlocked());
                        break;
                    case LIVE_EQ:
                        outcome = applyEq(job, archiveKey(), expected, () -> current.getAsBoolean()
                                && focusToken == focusLosses && unlocked());
                        break;
                    case STEP_VOLUME: outcome = job.stepVolume(expected, current, System::nanoTime); break;
                    default: throw new AssertionError();
                }
            } catch (RuntimeException fault) {
                if (!Thread.currentThread().isInterrupted()) note(this, CrashNote.describe(fault, "worker"));
                outcome = X8Client.Result.failure("invalid_data");
            }
            final X8Client.Result result = outcome;
            ui.post(() -> {
                if (job != active || !foreground || page == null || session.get() != token) return;
                ui.removeCallbacks(deadline);
                X8WidgetProvider.finished(job);
                writing = false;
                active = null;
                task = null;
                long now = SystemClock.elapsedRealtime();
                if (now >= expires) {
                    observed.clear();
                    reply(id, false, "\"timeout\"", job);
                    return;
                }
                if ((operation == Operation.CHANGE_CONTROL || operation == Operation.LIVE_EQ
                        || operation == Operation.ENABLE_PEQ
                        || operation == Operation.DEVICE_TOOL || "bluetooth".equals(kind))
                        && (focusToken != focusLosses || !hasWindowFocus() || !unlocked())) {
                    observed.clear();
                    reply(id, false, "\"paused\"", job);
                    return;
                }
                if (result.ok && !X8Discovery.current(this, route)) {
                    observed.clear();
                    reply(id, false, "\"offline\"", job);
                    return;
                }
                if (linking && result.ok) {
                    String error = acceptLink(host, job.identity(), expected, now);
                    if (!error.isEmpty()) {
                        reply(id, false, Json.encode(error));
                        return;
                    }
                }
                if (result.ok && (linking || pinnedRead)) linkedRoute = route;
                if (operation == Operation.STEP_VOLUME && result.ok) timings.add(job.stepTimes());
                if (result.ok && operation == Operation.LIVE_EQ) {
                    X8Client.EqReceipt receipt = job.eqReceipt();
                    bankOutput = receipt.output;
                    lastBank = receipt.bank;
                    observed.update(host, receipt.state, now);
                    X8WidgetProvider.observe(MainActivity.this, host, receipt.state);
                } else if (result.ok && "state".equals(kind)) {
                    Object output = ((Map<?,?>) Json.parse(result.json)).get("output");
                    int outputId = output instanceof Number ? ((Number) output).intValue() : -1;
                    if (outputId != bankOutput) lastBank = null;
                    bankOutput = outputId;
                } else if ("peq".equals(kind)) {
                    lastBank = result.ok ? result.json : null;
                }
                if (operation == Operation.STEP_VOLUME || operation == Operation.CHANGE_CONTROL
                        || "state".equals(kind) || "counter".equals(kind)) {
                    if (!result.ok) observed.clear();
                    else if ("counter".equals(kind)) observed.counter(result.json, now);
                    else {
                        observed.update(host, result.json, now);
                        X8WidgetProvider.observe(MainActivity.this, host, result.json);
                    }
                }
                reply(id, result.ok, result.json, job);
                if (result.ok && operation == Operation.DEVICE_TOOL && job.fileName() != null)
                    files.saveDeviceFile(job.fileName(), job.takeFile());
            });
        });
    }

    private void reply(int id, boolean ok, String safeJson) {
        reply(id, ok, safeJson, null);
    }

    private void reply(int id, boolean ok, String safeJson, X8Client job) {
        // No timers or extra requests on the page. Only a temporary EQ job
        // adds a fourth argument bound to the same request ID as its result.
        String timing = job == null ? null : job.eqTimingJson(!ok && "\"timeout\"".equals(safeJson));
        page.evaluateJavascript("if(window.x8Reply)window.x8Reply(" + id + "," + ok + "," + safeJson
                + (timing == null ? "" : "," + timing) + ");", null);
    }

    private void cancelJob() {
        X8Client old = active;
        if (old == null) return;
        X8WidgetProvider.finished(old);
        writing = false;
        active = null;
        ui.removeCallbacks(deadline);
        old.cancel();
        task.cancel(true);
        task = null;
        closer.execute(old::disconnect);
    }

    // While in the foreground, tell the dashboard when a local network returns so a
    // lost session is read again at once. Only reads follow; nothing is replayed.
    private void watchNetwork(boolean on) {
        ConnectivityManager cm = getSystemService(ConnectivityManager.class);
        if (cm == null) return;
        if (networkWatch != null) {
            try { cm.unregisterNetworkCallback(networkWatch); } catch (RuntimeException ignored) { }
            networkWatch = null;
        }
        if (!on) return;
        // This registration spans many request cancellations and reconnects.
        // The callback object itself identifies the active registration.
        ConnectivityManager.NetworkCallback watch = new ConnectivityManager.NetworkCallback() {
            @Override public void onAvailable(Network network) {
                ui.post(() -> {
                    if (networkWatch != this || !foreground || page == null || openingChild) return;
                    page.evaluateJavascript("if(window.x8NetworkBack)window.x8NetworkBack()", null);
                });
            }
        };
        try {
            cm.registerNetworkCallback(new NetworkRequest.Builder()
                    .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
                    .addTransportType(NetworkCapabilities.TRANSPORT_ETHERNET).build(), watch);
            networkWatch = watch;
        } catch (RuntimeException unavailable) { /* Too many callbacks or no permission: polling still recovers. */ }
    }

    @Override protected void onResume() {
        super.onResume();
        LockDialSession.revoke();
        if (openingChild) updatePanel.returning();
        openingChild = false;
        foreground = true;
        updatePanel.resume();
        openRequestedScreen();
        page.evaluateJavascript("if(window.x8Lifecycle)window.x8Lifecycle(true);", null);
        if (loadedDashboard) page.evaluateJavascript("if(window.x8StartLink)window.x8StartLink()", null);
        watchNetwork(true);
        files.resume();
        trackLevel.resume();
        meter.resume();
        mic.resume();
    }

    @Override protected void onPause() {
        foreground = false;
        watchNetwork(false);
        finder.stop();
        review = null;
        session.incrementAndGet();
        observed.clear();
        if (dialConsent != null) dialConsent.dismiss();
        cancelJob();
        mic.pause();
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
        watchNetwork(false);
        finder.close();
        finishBack(true);
        if (unregisterBack != null) unregisterBack.run();
        cancelJob();
        mic.close();
        page.removeJavascriptInterface("X8Mic");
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
