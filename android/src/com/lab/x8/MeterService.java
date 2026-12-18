package com.lab.x8;

import android.Manifest;
import android.annotation.TargetApi;
import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioPlaybackCaptureConfiguration;
import android.media.AudioRecord;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;
import com.lab.x8.PlaybackMeter.Session;

/** Android 10+ media playback only. Never creates a video surface or microphone source. */
@TargetApi(29)
public final class MeterService extends Service {
    private static final int RATE = 48000, CHANNELS = 2, SAMPLES = RATE * CHANNELS / 25;
    private static final int NOTICE = 0x5816;
    private static final String CHANNEL = "x8.playback", STOP = "com.lab.x8.STOP_PLAYER_METER";
    // The single-use grant stays in this process and is never serialized into a service intent.
    private static Session pending;
    private final Handler main = new Handler(Looper.getMainLooper());
    private Session active;
    private MediaProjection projection;

    static void launch(Context context, Session s) {
        if (pending != null) pending.end("stopped");
        pending = s;
        s.cleanup = () -> { if (pending == s) pending = null; };
        context.startForegroundService(new Intent(context, MeterService.class).putExtra("id", s.id));
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            if (pending == s) s.end("failed");
        }, 10000L);
    }

    private Notification notification(int id) {
        boolean tr = LibraryBridge.turkish();
        NotificationManager manager = getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL,
                tr ? "Müzik göstergeleri" : "Playback meters", NotificationManager.IMPORTANCE_LOW));
        Intent stop = new Intent(this, MeterService.class).setAction(STOP).putExtra("id", id);
        PendingIntent action = PendingIntent.getService(this, id, stop,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder builder = new Notification.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_meter)
                .setContentTitle(tr ? "X8 Monitor · Spektrum" : "X8 Monitor · Spectrum")
                .setContentText(tr ? "Telefonda çalan müzik analiz ediliyor." : "Analyzing music playing on this phone.")
                .setOngoing(true).setOnlyAlertOnce(true)
                .addAction(new Notification.Action.Builder(null, tr ? "Durdur" : "Stop", action).build());
        if (android.os.Build.VERSION.SDK_INT >= 31)
            builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        return builder.build();
    }

    @Override public int onStartCommand(Intent command, int flags, int startId) {
        int id = command == null ? -1 : command.getIntExtra("id", -1);
        if (command != null && STOP.equals(command.getAction())) {
            if (active != null && active.id == id) active.end("stopped");
            if (active == null && pending == null) stopSelfResult(startId);
            return START_NOT_STICKY;
        }
        Session s = pending;
        if (s == null || s.id != id || s.ended || s.grant == null) {
            if (active == null && pending == null) stopSelfResult(startId);
            return START_NOT_STICKY;
        }
        pending = null;
        if (active != null) {
            s.end("failed");
            return START_NOT_STICKY;
        }
        active = s;
        s.cleanup = this::release;
        try {
            startForeground(NOTICE, notification(id), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
            Intent grant = s.grant;
            s.grant = null;
            MediaProjectionManager manager = getSystemService(MediaProjectionManager.class);
            projection = manager.getMediaProjection(Activity.RESULT_OK, grant);
            if (projection == null) { s.end("denied"); return START_NOT_STICKY; }
            projection.registerCallback(new MediaProjection.Callback() {
                @Override public void onStop() { s.end("stopped"); }
            }, main);
            AudioPlaybackCaptureConfiguration input =
                    new AudioPlaybackCaptureConfiguration.Builder(projection)
                            .addMatchingUsage(AudioAttributes.USAGE_MEDIA).build();
            new Thread(() -> analyze(s, input), "X8-playback").start();
        } catch (SecurityException denied) { s.end("denied"); }
        catch (RuntimeException unavailable) { s.end("failed"); }
        return START_NOT_STICKY;
    }

    // Reads are nonblocking so a revoked projection cannot strand an audio thread.
    private void analyze(Session s, AudioPlaybackCaptureConfiguration input) {
        AudioRecord reader = null;
        try {
            if (s.ended) return;
            final int encoding = AudioFormat.ENCODING_PCM_16BIT, mask = AudioFormat.CHANNEL_IN_STEREO;
            int min = AudioRecord.getMinBufferSize(RATE, mask, encoding);
            if (min <= 0) throw new IllegalStateException();
            AudioFormat format = new AudioFormat.Builder().setSampleRate(RATE)
                    .setChannelMask(mask).setEncoding(encoding).build();
            reader = new AudioRecord.Builder().setAudioPlaybackCaptureConfig(input)
                    .setAudioFormat(format).setBufferSizeInBytes(Math.max(min, 4 * SAMPLES)).build();
            if (reader.getState() != AudioRecord.STATE_INITIALIZED || reader.getChannelCount() != CHANNELS
                    || reader.getSampleRate() != RATE) throw new IllegalStateException();
            Spectrum analyzer = new Spectrum(RATE, CHANNELS);
            short[] pcm = new short[SAMPLES];
            if (s.ended) return;
            reader.startRecording();
            if (reader.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING)
                throw new IllegalStateException();
            int filled = 0;
            long last = SystemClock.elapsedRealtime();
            while (!s.ended) {
                int n = reader.read(pcm, filled, SAMPLES - filled, AudioRecord.READ_NON_BLOCKING);
                if (n < 0 || n % CHANNELS != 0) throw new IllegalStateException();
                if (n == 0) {
                    if (SystemClock.elapsedRealtime() - last > 4000) throw new IllegalStateException();
                    SystemClock.sleep(8);
                    continue;
                }
                filled += n;
                if (filled == SAMPLES && !s.ended) {
                    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED)
                        throw new SecurityException();
                    analyzer.push(pcm, filled);
                    s.frame(analyzer.frame());
                    filled = 0;
                    last = SystemClock.elapsedRealtime();
                }
            }
        } catch (SecurityException denied) { main.post(() -> s.end("denied")); }
        catch (RuntimeException unavailable) { main.post(() -> s.end("failed")); }
        finally {
            if (reader != null) {
                try { reader.stop(); } catch (RuntimeException ignored) {}
                reader.release();
            }
        }
    }

    private void release() {
        active = null;
        if (projection != null) {
            try { projection.stop(); } catch (RuntimeException ignored) {}
            projection = null;
        }
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override public void onDestroy() {
        if (active != null) active.end("stopped");
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
