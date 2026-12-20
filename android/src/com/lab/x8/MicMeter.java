package com.lab.x8;

import android.Manifest;
import android.content.pm.PackageManager;
import android.media.AudioDeviceInfo;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioRecord;
import android.media.AudioRecordingConfiguration;
import android.media.MediaRecorder.AudioSource;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.webkit.JavascriptInterface;
import java.util.Arrays;
import java.util.concurrent.atomic.AtomicInteger;

/** Foreground, built-in microphone only. No recording file, service, or network output. */
public final class MicMeter {
    private static final AtomicInteger IDS = new AtomicInteger();
    private static final int RATE = MicLoudness.RATE, BLOCK = MicLoudness.BLOCK;
    private final MainActivity owner;
    private final PlaybackMeter playback;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Object hardware = new Object();
    private volatile MicSession current;
    private volatile boolean resumed, closed;

    MicMeter(MainActivity owner, PlaybackMeter playback) {
        this.owner = owner;
        this.playback = playback;
    }

    boolean active() {
        MicSession s = current;
        return s != null && s.active();
    }

    @JavascriptInterface public String state() {
        MicSession s = current;
        return s == null ? MicSession.IDLE : s.poll(SystemClock.elapsedRealtime());
    }

    @JavascriptInterface public synchronized boolean start() {
        if (closed || !resumed || active()) return false;
        MicSession s = current = new MicSession(0x7900 + (IDS.getAndIncrement() & 0x3ff));
        playback.stop();
        ui.post(() -> advance(s));
        return true;
    }

    @JavascriptInterface public void stop() {
        MicSession s = current;
        if (s != null) s.end("stopped");
    }

    @JavascriptInterface public boolean reset() {
        MicSession s = current;
        return s != null && s.reset();
    }

    private boolean granted() {
        return owner.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    // Main thread. A system permission sheet can pause the activity. Starting
    // audio requires both a grant for this request and the resumed activity.
    private void advance(MicSession s) {
        if (s == null || current != s || !s.active() || !resumed || closed || s.asking()) return;
        if (owner.isFinishing() || owner.isDestroyed()) { s.end("stopped"); return; }
        try {
            if (!granted()) {
                if (s.fresh() && s.ask())
                    owner.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, s.id);
                else s.end("denied");
                return;
            }
            if (s.open(SystemClock.elapsedRealtime())) {
                new Thread(() -> {
                    synchronized (hardware) {
                        if (s.active()) measure(s);
                    }
                }, "X8-microphone").start();
            }
        } catch (SecurityException denied) { s.end("denied"); }
        catch (RuntimeException ex) { s.end("failed"); }
    }

    void permission(int request, int[] results) {
        MicSession s = current;
        if (s == null || request != s.id || !s.asking()) return;
        s.permission(request, results.length == 1 && results[0] == PackageManager.PERMISSION_GRANTED);
        advance(s);
    }

    void resume() { resumed = true; advance(current); }
    synchronized void pause() {
        resumed = false;
        MicSession s = current;
        if (s != null && !s.asking()) s.end("stopped");
    }

    synchronized void close() {
        closed = true;
        stop();
        ui.removeCallbacksAndMessages(null);
    }

    private static void release(AudioRecord r) {
        if (r == null) return;
        try { r.stop(); } catch (RuntimeException ignored) {}
        try { r.release(); } catch (RuntimeException ignored) {}
    }

    private static AudioRecord open(MicSession s, AudioManager manager) {
        int encoding = AudioFormat.ENCODING_PCM_16BIT, mask = AudioFormat.CHANNEL_IN_MONO;
        int min = AudioRecord.getMinBufferSize(RATE, mask, encoding);
        if (min <= 0) return null;
        AudioFormat format = new AudioFormat.Builder().setSampleRate(RATE)
                .setChannelMask(mask).setEncoding(encoding).build();
        AudioDeviceInfo mic = null;
        for (AudioDeviceInfo d : manager.getDevices(AudioManager.GET_DEVICES_INPUTS)) {
            if (d.getType() == AudioDeviceInfo.TYPE_BUILTIN_MIC) { mic = d; break; }
        }
        if (mic == null) return null;
        boolean raw = Boolean.parseBoolean(manager.getProperty(AudioManager.PROPERTY_SUPPORT_AUDIO_SOURCE_UNPROCESSED));
        for (int source : new int[]{AudioSource.UNPROCESSED, AudioSource.VOICE_RECOGNITION, AudioSource.MIC}) {
            if (!s.active()) return null;
            if (source == AudioSource.UNPROCESSED && !raw) continue;
            AudioRecord r = null;
            try {
                AudioRecord.Builder builder = new AudioRecord.Builder().setAudioSource(source)
                        .setAudioFormat(format).setBufferSizeInBytes(Math.max(min, 6 * BLOCK));
                if (Build.VERSION.SDK_INT >= 30) builder.setPrivacySensitive(true);
                r = builder.build();
                if (r.getState() == AudioRecord.STATE_INITIALIZED && r.getSampleRate() == RATE
                        && r.getChannelCount() == 1 && r.setPreferredDevice(mic) && s.active()) {
                    r.startRecording();
                    if (r.getRecordingState() == AudioRecord.RECORDSTATE_RECORDING) return r;
                }
            } catch (SecurityException denied) { release(r); throw denied; }
            catch (RuntimeException unsupported) { /* Retry a different input preset. */ }
            release(r);
        }
        return null;
    }

    private static boolean silenced(AudioManager manager, AudioRecord r) {
        if (manager.isMicrophoneMute()) return true;
        if (Build.VERSION.SDK_INT >= 29) {
            AudioRecordingConfiguration c = r.getActiveRecordingConfiguration();
            if (c != null && c.isClientSilenced()) return true;
        }
        return false;
    }

    private void measure(MicSession s) {
        AudioRecord r = null;
        short[] block = new short[BLOCK];
        try {
            AudioManager manager = owner.getSystemService(AudioManager.class);
            if (manager == null) { s.end("failed"); return; }
            if (!granted()) { s.end("denied"); return; }
            if (manager.isMicrophoneMute()) { s.end("blocked"); return; }
            r = open(s, manager);
            if (r == null) { s.end("failed"); return; }
            String source = r.getAudioSource() == AudioSource.UNPROCESSED ? "unprocessed"
                    : r.getAudioSource() == AudioSource.VOICE_RECOGNITION ? "voice" : "mic";
            MicLoudness meter = new MicLoudness();
            int version = s.revision(), filled = 0, route = -1, silent = 0;
            long last = SystemClock.elapsedRealtime();
            while (s.active()) {
                long now = SystemClock.elapsedRealtime();
                if (s.expired(now) || now - last > 2500) { s.end("interrupted"); break; }
                if (version != s.revision()) {
                    version = s.revision();
                    meter = new MicLoudness();
                    filled = 0;
                }
                int n = r.read(block, filled, BLOCK - filled, AudioRecord.READ_NON_BLOCKING);
                if (n < 0) { s.end("interrupted"); break; }
                if (n == 0) { SystemClock.sleep(8); continue; }
                filled += n;
                if (filled != BLOCK || !s.active()) continue;
                if (!granted()) { s.end("denied"); break; }
                if (silenced(manager, r)) { s.end("blocked"); break; }
                // setPreferredDevice is only a preference. Never mix routes in
                // one loudness history or reuse a reference after switching.
                AudioDeviceInfo actual = r.getRoutedDevice();
                if (actual == null || actual.getType() != AudioDeviceInfo.TYPE_BUILTIN_MIC
                        || (route >= 0 && actual.getId() != route)) {
                    s.end("interrupted");
                    break;
                }
                route = actual.getId();
                silent++;
                for (short sample : block) if (sample != 0) { silent = 0; break; }
                if (silent >= 30) { s.end("blocked"); break; }
                s.frame(version, meter.analyze(block, source));
                filled = 0;
                last = now;
            }
        } catch (SecurityException denied) { s.end("denied"); }
        catch (RuntimeException unavailable) { s.end("failed"); }
        finally {
            release(r);
            Arrays.fill(block, (short) 0);
        }
    }
}
