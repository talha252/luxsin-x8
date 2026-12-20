package com.lab.x8;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import java.util.concurrent.atomic.AtomicInteger;

/** User-initiated playback meter. Only a bounded, numeric summary reaches the page. */
public final class PlaybackMeter {
    private static final int BEGIN = 0, PERMISSION = 1, PROMPT = 2, CONSENT = 3, READY = 4, SENT = 5;
    private static final AtomicInteger ids = new AtomicInteger();
    private final MainActivity owner;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private volatile Session current;
    private volatile boolean resumed, closed;

    private volatile MicMeter microphone;
    void setMic(MicMeter meter) { microphone = meter; }

    PlaybackMeter(MainActivity owner) { this.owner = owner; }

    // No Activity, WebView or PCM references in the service handoff. Permission
    // results are tied to a single session, including after an activity restart.
    static final class Session {
        final int id = 0x5900 + (ids.getAndIncrement() & 0x1fff);
        private volatile String json = empty("asking");
        volatile boolean ended;
        int phase = BEGIN;
        Intent grant;
        Runnable cleanup;
        private long seq;

        synchronized void frame(String values) {
            if (!ended) json = "{\"status\":\"running\",\"seq\":" + ++seq + ",\"frame\":" + values + "}";
        }

        // All state transitions except frame submission happen on the main thread.
        void end(String status) {
            synchronized (this) {
                if (ended) return;
                ended = true;
                json = empty(status);
            }
            grant = null;
            Runnable stop = cleanup;
            cleanup = null;
            if (stop != null) stop.run();
        }
    }

    private static String empty(String status) {
        return "{\"status\":\"" + status + "\",\"seq\":0,\"frame\":null}";
    }

    @JavascriptInterface public String state() {
        Session s = current;
        return Build.VERSION.SDK_INT < 29 ? empty("unsupported") : s == null ? empty("idle") : s.json;
    }

    @JavascriptInterface public synchronized boolean start() {
        if (Build.VERSION.SDK_INT < 29 || !resumed || closed || (microphone != null && microphone.active())
                || (current != null && !current.ended))
            return false;
        Session s = current = new Session();
        ui.post(() -> {
            if (!resumed || closed) s.end("stopped");
            else advance(s);
        });
        return true;
    }

    @JavascriptInterface public void stop() {
        Session s = current;
        if (s != null) ui.post(() -> s.end("stopped"));
    }

    // Each prompt pauses the Activity. Defer the next prompt or service start
    // until Android has actually returned the app to the foreground.
    private void advance(Session s) {
        if (s == null || current != s || s.ended || !resumed || closed) return;
        if (owner.isFinishing() || owner.isDestroyed()) { s.end("stopped"); return; }
        try {
            if (s.phase == BEGIN) {
                if (owner.checkSelfPermission(Manifest.permission.RECORD_AUDIO)
                        != PackageManager.PERMISSION_GRANTED) {
                    s.phase = PERMISSION;
                    owner.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, s.id);
                    return;
                }
                s.phase = PROMPT;
            }
            if (s.phase == PROMPT) {
                MediaProjectionManager manager = owner.getSystemService(MediaProjectionManager.class);
                if (manager == null) { s.end("unsupported"); return; }
                s.phase = CONSENT;
                owner.startActivityForResult(manager.createScreenCaptureIntent(), s.id);
            } else if (s.phase == READY && Build.VERSION.SDK_INT >= 29) {
                s.phase = SENT;
                MeterService.launch(owner, s);
            }
        } catch (SecurityException denied) { s.end("denied"); }
        catch (RuntimeException unavailable) { s.end("failed"); }
    }

    void permission(int request, int[] results) {
        Session s = current;
        if (s == null || s.ended || request != s.id || s.phase != PERMISSION) return;
        if (results.length != 1 || results[0] != PackageManager.PERMISSION_GRANTED) {
            s.end("denied");
            return;
        }
        s.phase = PROMPT;
        advance(s);
    }

    void result(int request, int code, Intent data) {
        Session s = current;
        if (s == null || s.ended || request != s.id || s.phase != CONSENT) return;
        if (code != Activity.RESULT_OK || data == null) { s.end("denied"); return; }
        s.grant = data;
        s.phase = READY;
        advance(s);
    }

    void resume() { resumed = true; advance(current); }

    synchronized void pause() {
        resumed = false;
        Session s = current;
        if (s != null && s.phase != PERMISSION && s.phase != CONSENT) s.end("stopped");
    }

    synchronized void close() {
        closed = true;
        if (current != null) current.end("stopped");
        ui.removeCallbacksAndMessages(null);
    }
}
