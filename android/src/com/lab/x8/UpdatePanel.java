package com.lab.x8;

import android.app.Activity;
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
    private final Activity owner;
    private volatile boolean active;
    private int generation;
    private AlertDialog dialog;

    UpdatePanel(Activity activity) { this.owner = activity; }
    void resume() {
        active = true;
        Updates.resume(owner);
    }
    void pause() { active = false; generation++; }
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
                switch (name) {
                    case "github":
                        owner.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(TEMPLATE))); break;
                    case "connect": connect(); break;
                    case "check": Updates.manual(owner, null); break;
                    case "pause": Updates.mode(owner, false); break;
                    case "resume": Updates.mode(owner, true); break;
                    case "forget": forget(); break;
                    case "install": install(); break;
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
                + "Sonrasında uygulama kotasız ağlarda günde bir kez yeni sürümleri kontrol edip indirir."
                : "Paste a fine-grained token with read-only Contents access to talha252/luxsin-x8. "
                + "This starts a check now and enables daily automatic updates on unmetered networks.")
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
            Updates.manual(owner, token);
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

    private void install() {
        if (!owner.getPackageManager().canRequestPackageInstalls()) {
            owner.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + owner.getPackageName())));
            return;
        }
        int request = generation;
        Updates.confirm(owner, file -> owner.runOnUiThread(() -> {
            if (!active || request != generation || owner.isFinishing() || owner.isDestroyed()) return;
            try { UpdateInstaller.install(owner, file); }
            catch (IOException unavailable) { Updates.installFailed(owner); }
        }));
    }
}
