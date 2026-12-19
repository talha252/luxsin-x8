package com.lab.x8;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.os.SystemClock;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Fixed, packaged asset only. No deep links, remote frames, local files or content providers. */
abstract class AssetActivity extends Activity {
    private static boolean watching;
    private static long lastRendererLoss;
    protected WebView page;

    // Keep a message-free note of the last failure for the diagnostics report.
    static void note(Context context, String what) {
        String when = new SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.ROOT).format(new Date());
        String text = when + " " + what;
        context.getSharedPreferences("local", MODE_PRIVATE).edit()
                .putString("lastProblem", text.length() > CrashNote.MAX ? text.substring(0, CrashNote.MAX) : text)
                .commit();
    }

    private static synchronized void watchCrashes(Context app) {
        if (watching) return;
        watching = true;
        final Thread.UncaughtExceptionHandler previous = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((thread, failure) -> {
            try { note(app, CrashNote.describe(failure, thread.getName())); } catch (Throwable ignored) { }
            if (previous != null) previous.uncaughtException(thread, failure);
        });
    }
    abstract boolean simulator();
    String pageName() { return simulator() ? "simulator.html" : "index.html"; }
    void initialize() {}
    void loaded() {}
    void closing() {}

    @SuppressLint("SetJavaScriptEnabled")
    @SuppressWarnings("deprecation")
    @Override protected final void onCreate(Bundle state) {
        super.onCreate(state);
        watchCrashes(getApplicationContext());
        final boolean offline = simulator();
        final String entry = "file:///android_asset/" + pageName();
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xff0b1016);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets b = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(b.left, b.top, b.right, b.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        page = new WebView(this);
        page.setBackgroundColor(0xff0b1016);
        page.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        WebSettings s = page.getSettings();
        s.setBlockNetworkLoads(true);
        s.setAllowContentAccess(false);
        // Packaged android_asset URLs still work with general file access disabled.
        s.setAllowFileAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(false);
        s.setGeolocationEnabled(false);
        s.setDomStorageEnabled(offline);
        s.setJavaScriptEnabled(true);
        page.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                if (page == view && entry.equals(url)) loaded();
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
            // Android can stop the page renderer to reclaim memory, or it can crash.
            // Unhandled, that ends the whole app. Rebuild the screen instead: every
            // session token resets and no X8 command is replayed. A second loss
            // within 30 s closes the screen rather than looping.
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                if (view != page || isFinishing()) return true;
                note(AssetActivity.this, "page renderer " + (detail.didCrash() ? "crashed" : "stopped for memory")
                        + " in " + getClass().getSimpleName());
                long now = SystemClock.elapsedRealtime();
                boolean repeat = lastRendererLoss != 0 && now - lastRendererLoss < 30000;
                lastRendererLoss = now;
                if (repeat) finish();
                else recreate();
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith("file:///android_asset/") && url.indexOf("..") < 0) return null;
                return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
            }
        });
        root.addView(page, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        initialize();
        if (!isFinishing()) page.loadUrl(entry);
    }

    @Override protected void onResume() {
        super.onResume();
        page.onResume();
    }

    @Override protected void onPause() {
        page.onPause();
        super.onPause();
    }

    @Override protected final void onDestroy() {
        closing();
        ((FrameLayout)page.getParent()).removeView(page);
        page.destroy();
        page = null;
        super.onDestroy();
    }
}
