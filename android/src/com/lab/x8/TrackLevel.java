package com.lab.x8;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.webkit.JavascriptInterface;
import java.io.IOException;
import java.util.concurrent.Future;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.SynchronousQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicBoolean;

/** Single-use, user-selected audio. The page receives two numbers or a fixed error. */
public final class TrackLevel {
    private static final int PICKER = 0x5813, TIMEOUT_MS = 20000;
    private final MainActivity owner;
    private final Handler ui = new Handler(Looper.getMainLooper());
    // A provider stuck in native code cannot accumulate queued work.
    private final ThreadPoolExecutor worker = new ThreadPoolExecutor(0, 1, 10, TimeUnit.SECONDS,
            new SynchronousQueue<Runnable>());
    private final AtomicBoolean busy = new AtomicBoolean();
    private volatile boolean closed, resumed;
    private Request current; // Main thread only.

    private final class Request {
        final CancellationSignal signal = new CancellationSignal();
        Future<?> task;
        String result;
        final Runnable timeout = () -> {
            if (current != this || result != null) return;
            cancel();
            finish(this, error("timeout"));
        };

        void cancel() {
            ui.removeCallbacks(timeout);
            if (task != null) task.cancel(true);
            signal.cancel();
        }
    }

    TrackLevel(MainActivity owner) { this.owner = owner; }

    @JavascriptInterface public boolean pick() {
        if (!resumed || closed || !busy.compareAndSet(false, true)) return false;
        ui.post(() -> {
            if (closed) return;
            Request request = current = new Request();
            if (!resumed || owner.isFinishing() || owner.isDestroyed()) {
                finish(request, error("cancelled"));
                return;
            }
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("audio/*")
                    .addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_LOCAL_ONLY, true);
            try {
                owner.startActivityForResult(intent, PICKER);
            } catch (RuntimeException unavailable) { finish(request, error("unsupported")); }
        });
        return true;
    }

    void result(int code, int status, Intent data) {
        Request request = current;
        if (closed || code != PICKER || request == null || request.result != null || request.task != null)
            return;
        if (status != Activity.RESULT_OK) {
            finish(request, error("cancelled"));
            return;
        }
        Uri uri = data == null ? null : data.getData();
        if (uri == null || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())
                || uri.getAuthority() == null || uri.getAuthority().isEmpty()
                || uri.getAuthority().endsWith(owner.getPackageName() + ".updates")) {
            finish(request, error("unsupported"));
            return;
        }
        long deadline = SystemClock.elapsedRealtime() + TIMEOUT_MS;
        try {
            request.task = worker.submit(() -> {
                String reply = analyze(uri, request.signal, deadline);
                ui.post(() -> finish(request, reply));
            });
            ui.postDelayed(request.timeout, TIMEOUT_MS);
        } catch (RejectedExecutionException unavailable) { finish(request, error("timeout")); }
    }

    private String analyze(Uri uri, CancellationSignal signal, long deadline) {
        try {
            TrackRms rms = TrackDecoder.analyze(owner.getContentResolver(), uri, signal, deadline);
            if (SystemClock.elapsedRealtime() >= deadline) return error("timeout");
            double db = rms.db();
            if (!Double.isFinite(db)) return error("silence");
            return "true," + db + "," + rms.seconds() + ",''";
        } catch (TimeoutException timeout) {
            return error("timeout");
        } catch (IOException | RuntimeException failed) {
            return error("unsupported");
        }
    }

    private static String error(String code) { return "false,0,0,'" + code + "'"; }

    private void finish(Request request, String args) {
        if (closed || current != request || request.result != null) return;
        ui.removeCallbacks(request.timeout);
        request.result = args;
        deliver();
    }

    private void deliver() {
        if (closed || !resumed || current == null || current.result == null || owner.page == null) return;
        String args = current.result;
        current = null;
        busy.set(false);
        owner.page.evaluateJavascript("if(typeof window.x8TrackLevel==='function')window.x8TrackLevel("
                + args + ");", null);
    }

    void resume() { resumed = true; deliver(); }
    void pause() { resumed = false; }
    void close() {
        closed = true;
        if (current != null) current.cancel();
        current = null;
        worker.shutdownNow();
    }
}
