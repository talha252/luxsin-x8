package com.lab.x8;

import android.content.Context;
import android.net.Network;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.function.BiConsumer;

/** Foreground discovery. All search state and callbacks belong to the main thread. */
final class X8Finder {
    private static final long LIMIT_MS = 7500;
    private final Context context;
    private final X8Discovery discovery;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService readers = Executors.newFixedThreadPool(3);
    private final ExecutorService closer = Executors.newSingleThreadExecutor();
    private Search current;
    private boolean closed;

    X8Finder(Context context) {
        this.context = context.getApplicationContext();
        discovery = new X8Discovery(this.context);
    }

    void start(String pinned, BiConsumer<String,String> callback) {
        if (closed) return;
        stop();
        Search search = new Search(pinned, callback);
        current = search;
        ui.postDelayed(search.deadline, LIMIT_MS);
        if (search.network == null) {
            ui.post(() -> search.finished("network"));
            return;
        }
        try {
            discovery.start(search);
        } catch (RuntimeException unavailable) {
            search.finished("network");
        }
    }

    void stop() {
        Search old = current;
        if (old == null) return;
        current = null;
        ui.removeCallbacks(old.deadline);
        discovery.stop();
        for (Map.Entry<X8Client,Future<?>> entry : old.pending.entrySet()) {
            X8Client job = entry.getKey();
            job.cancel();
            entry.getValue().cancel(true);
            closer.execute(job::disconnect);
        }
        old.pending.clear();
    }

    void close() {
        closed = true;
        stop();
        readers.shutdownNow();
        // Allow any already scheduled disconnects to finish off the main thread.
        closer.shutdown();
    }

    private final class Search implements X8Discovery.Listener {
        final Network network = X8Discovery.active(context);
        final long expires = SystemClock.elapsedRealtime() + LIMIT_MS;
        final Runnable deadline = this::deliver;
        final Map<X8Client,Future<?>> pending = new HashMap<>();
        final X8CandidateList results;
        final BiConsumer<String,String> callback;
        boolean ended, unavailable;

        Search(String pinned, BiConsumer<String,String> callback) {
            results = new X8CandidateList(pinned);
            this.callback = callback;
        }

        private boolean sameNetwork() {
            return network != null && network.equals(X8Discovery.active(context));
        }

        @Override public void candidate(String ip) {
            if (current != this || ended || SystemClock.elapsedRealtime() >= expires
                    || !sameNetwork() || !results.admit(ip)) return;
            // Never follow a URL in an advertisement. Use only the fixed X8
            // state endpoint, bound to the local network the search started on.
            X8Client job = new X8Client(ip, "state", url -> {
                if (!sameNetwork() || SystemClock.elapsedRealtime() >= expires) throw new IOException();
                return (HttpURLConnection) network.openConnection(url, Proxy.NO_PROXY);
            });
            pending.put(job, readers.submit(() -> {
                boolean valid = job.read().ok;
                ui.post(() -> {
                    if (current != this) return;
                    pending.remove(job);
                    if (SystemClock.elapsedRealtime() >= expires) {
                        deliver();
                        return;
                    }
                    results.checked(ip, valid, job.identity());
                    if (ended && pending.isEmpty()) deliver();
                });
            }));
        }

        @Override public void finished(String code) {
            if (current != this || ended) return;
            ended = true;
            unavailable = "network".equals(code);
            if (unavailable || pending.isEmpty()) deliver();
        }

        private void deliver() {
            if (current != this) return;
            boolean lost = unavailable || !sameNetwork();
            stop();
            callback.accept(lost ? "[]" : results.json(), lost ? "network" : "");
        }
    }
}
