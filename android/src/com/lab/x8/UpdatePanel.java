package com.lab.x8;

import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import android.text.InputFilter;
import android.text.InputType;
import android.view.View;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.webkit.JavascriptInterface;
import android.widget.EditText;
import android.widget.Toast;

import java.io.IOException;

/** No credential, destination, filename or install intent can be supplied by the web UI. */
public final class UpdatePanel {
    private static final String TEMPLATE =
        "https://github.com/settings/personal-access-tokens/new?name=X8+Monitor&target_name=talha252&contents=read";
    private final MainActivity owner;
    private final UpdateLaunch launch = new UpdateLaunch();
    private final Handler ui = new Handler(Looper.getMainLooper());
    private volatile boolean active;
    private volatile AlertDialog dialog;
    private final Runnable poll = new Runnable() {
        @Override public void run() {
            if (!active || Updates.publicFeed(owner) || !Updates.enabled(owner) || owner.isDestroyed() || owner.isFinishing()) return;
            int request = launch.token();
            if (!canInstall(request) || InstallSession.active()) {
                ui.postDelayed(this, 30000L);
                return;
            }
            // Discover and stage while listening. Never launch an installer from a timer.
            boolean started = Updates.foreground(owner, null, true, () -> ui.post(() -> {
                if (launch.valid(request)) Updates.notifyVerified(owner, true);
            }));
            ui.postDelayed(this, started ? UpdateLaunch.CHECK_INTERVAL : 30000L);
        }
    };

    private void schedulePoll() {
        ui.removeCallbacks(poll);
        if (active && !Updates.publicFeed(owner)) ui.postDelayed(poll, UpdateLaunch.CHECK_INTERVAL);
    }

    UpdatePanel(MainActivity activity) { this.owner = activity; }
    void resume() {
        // Leave the bridge read-only and never start polling on other variants.
        if (!Updates.supportsFeed(owner)) return;
        active = true;
        Updates.resume(owner);
        UpdateLaunch.Next next = launch.resume(Updates.enabled(owner), Updates.allowed(owner));
        if (next == UpdateLaunch.Next.INSTALL) install(false);
        else if (next == UpdateLaunch.Next.CHECK) check(null, true);
        schedulePoll();
    }

    void returning() { launch.returning(); }
    void stopped() { launch.stopped(); }
    void pause() {
        active = false;
        launch.pause();
        ui.removeCallbacksAndMessages(null);
    }
    void close() {
        pause();
        if (dialog != null) dialog.dismiss();
    }

    @JavascriptInterface public String state() {
        try { return Updates.state(owner); }
        catch (RuntimeException e) { return "{}"; }
    }

    @JavascriptInterface public void action(String name) {
        if (!active || name == null || name.length() > 16) return;
        owner.runOnUiThread(() -> {
            if (!active || owner.isFinishing() || owner.isDestroyed() || dialog != null) return;
            try {
                // Credential, notification and external setup actions are private-feed only.
                if (Updates.publicFeed(owner) && !("check".equals(name) || "pause".equals(name)
                        || "resume".equals(name) || "install".equals(name))) return;
                switch (name) {
                    case "github":
                        owner.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(TEMPLATE)));
                        returning(); break;
                    case "connect": connect(); break;
                    case "check": check(null, false); break;
                    case "pause": Updates.mode(owner, false); ui.removeCallbacks(poll); break;
                    case "resume":
                        Updates.mode(owner, true);
                        if (!Updates.publicFeed(owner)) { check(null, true); schedulePoll(); }
                        break;
                    case "notifications": UpdateAlerts.settings(owner); returning(); break;
                    case "forget": forget(); break;
                    case "permission": permission(false); break;
                    case "install": install(false); break;
                    default: break;
                }
            } catch (RuntimeException unavailable) {
                message(LibraryBridge.turkish() ? "Bu işlem bu telefonda kullanılamıyor."
                        : "This action is unavailable on this phone.");
            }
        });
    }

    private void message(String text) {
        Toast.makeText(owner, text, Toast.LENGTH_LONG).show();
    }

    private void connect() {
        boolean tr = LibraryBridge.turkish();
        EditText field = new EditText(owner);
        field.setSingleLine();
        field.setHint("github_pat_…");
        field.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD |
                InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        field.setImeOptions(EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING | EditorInfo.IME_ACTION_DONE);
        field.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        field.setSaveEnabled(false);
        field.setFilters(new InputFilter[]{ new InputFilter.LengthFilter(300) });
        dialog = new AlertDialog.Builder(owner).setTitle(tr ? "Özel depoya bağlan" : "Connect private updates")
            .setMessage(tr ? "talha252/luxsin-x8 deposu için yalnızca Contents okuma izni olan bir "
                + "GitHub erişim anahtarı (fine-grained) yapıştırın. Güncellemeler şimdi kontrol edilir. "
                + "Açılışta ve açıkken 15 dakikada bir, mobil veri dahil kontrol eder. Android izin verirse açılışta yükler."
                : "Paste a fine-grained token with read-only Contents access to talha252/luxsin-x8. "
                + "Checks now, on launch and every 15 minutes while open, including mobile data. Installs at launch when Android allows.")
            .setView(field)
            .setNegativeButton(tr ? "İptal" : "Cancel", null)
            .setPositiveButton(tr ? "Bağlan" : "Connect", null).create();
        dialog.setOnDismissListener(d -> { field.setText(""); dialog = null; });
        dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        dialog.show();
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
            if (!active) return;
            String token = field.getText().toString().trim();
            if (!token.matches("github_pat_[A-Za-z0-9_]{16,240}")) {
                field.setError(tr ? "Bir GitHub erişim anahtarı (fine-grained) girin."
                        : "Enter a fine-grained GitHub token.");
                return;
            }
            dialog.dismiss();
            check(token, false);
            schedulePoll();
        });
        field.requestFocus();
    }

    private void forget() {
        boolean tr = LibraryBridge.turkish();
        dialog = new AlertDialog.Builder(owner).setTitle(tr ? "Güncelleme bağlantısı kesilsin mi?" : "Disconnect updates?")
            .setMessage(tr ? "Kayıtlı erişim anahtarı ve bekleyen güncelleme bu telefondan silinir. "
                + "Anahtarı GitHub üzerinden de iptal edebilirsiniz. EQ taslakları telefonda kalır."
                : "Remove the saved access token and any waiting update from this phone. "
                + "You can also revoke the token on GitHub. EQ drafts stay on the phone.")
            .setNegativeButton(tr ? "İptal" : "Cancel", null)
            .setPositiveButton(tr ? "Bağlantıyı kes" : "Disconnect",
                    (d, which) -> { if (active) Updates.forget(owner); }).create();
        dialog.setOnDismissListener(d -> dialog = null);
        dialog.show();
    }

    private void check(String token, boolean startup) {
        int request = launch.token();
        if (startup && (!Updates.enabled(owner) || InstallSession.active())) return;
        boolean started = Updates.foreground(owner, token, startup, () -> ui.post(() -> {
            if (!launch.valid(request)) return;
            Updates.notifyVerified(owner, true);
            if (!Updates.publicFeed(owner) && canInstall(request) && Updates.allowed(owner)
                    && launch.claim(request, Updates.autoInstallable(owner))) install(true);
        }));
        // A running background download must not swallow a new launch check.
        if (!started && startup) ui.postDelayed(() -> {
            if (launch.valid(request)) check(null, true);
        }, 500);
    }

    boolean canInstall(int request) {
        return launch.valid(request) && dialog == null && !owner.writing
                && !owner.isFinishing() && !owner.isDestroyed();
    }

    boolean approve(int request, Intent intent) {
        if (!canInstall(request)) return false;
        try {
            owner.startActivity(intent);
            returning();
            return true;
        } catch (RuntimeException unavailable) { return false; }
    }

    private void permission(boolean installOnGrant) {
        try {
            owner.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + owner.getPackageName())));
            launch.requestPermission(installOnGrant);
        } catch (RuntimeException unavailable) { Updates.installFailed(owner); }
    }

    private void install(boolean automatic) {
        if (automatic && (Updates.publicFeed(owner) || !Updates.enabled(owner))) return;
        if (!Updates.allowed(owner)) {
            if (!automatic) permission(!Updates.publicFeed(owner));
            return;
        }
        int request = launch.token();
        Updates.confirm(owner, (file, release) -> {
            if ((automatic || Updates.publicFeed(owner)) && Build.VERSION.SDK_INT >= 31) {
                InstallSession.begin(owner.getApplicationContext(), this, request, file, release);
                return;
            }
            // Older Android versions and manual retries use the system confirmation UI.
            ui.post(() -> {
                if (!canInstall(request) || (automatic && !Updates.enabled(owner))) return;
                try {
                    UpdateInstaller.install(owner, file);
                    // The legacy installer has no cancellation callback. Offer manual retry.
                    if (automatic) Updates.suppressRepeatPrompt(owner);
                    returning();
                } catch (IOException unavailable) { Updates.installFailed(owner); }
            });
        });
    }
}
