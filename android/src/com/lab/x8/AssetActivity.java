package com.lab.x8;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;

/** Fixed, packaged asset only. No deep links, remote frames, local files or content providers. */
abstract class AssetActivity extends Activity {
    protected WebView page;
    abstract boolean simulator();
    String pageName() { return simulator() ? "simulator.html" : "index.html"; }
    void initialize() {}
    void loaded() {}
    void closing() {}

    @SuppressLint("SetJavaScriptEnabled")
    @SuppressWarnings("deprecation")
    @Override protected final void onCreate(Bundle state) {
        super.onCreate(state);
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
