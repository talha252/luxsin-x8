package com.lab.x8;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.widget.Toast;

/** Only the verified version label is exposed. No release text, URLs or credentials. */
final class UpdateAlerts {
    static final String OPEN = "com.lab.x8.OPEN_APP_UPDATES";
    static final int PERMISSION = 0x3817;
    private static final int ID = 3817;
    private static final String CHANNEL = "app-releases";

    private UpdateAlerts() {}

    static boolean allowed(Context c) {
        try {
            NotificationManager manager = c.getSystemService(NotificationManager.class);
            if (manager == null || !manager.areNotificationsEnabled()) return false;
            if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) return false;
            NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
            return channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
        } catch (RuntimeException unavailable) { return false; }
    }

    // Only invoked from the user-facing control in App updates. Never ask on launch.
    static void settings(MainActivity owner) {
        if (Build.VERSION.SDK_INT >= 33 && owner.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            android.content.SharedPreferences p = owner.getSharedPreferences("local", Context.MODE_PRIVATE);
            if (!p.getBoolean("askedForAlerts", false)
                    || owner.shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)) {
                p.edit().putBoolean("askedForAlerts", true).apply();
                owner.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, PERMISSION);
                return;
            }
        }
        NotificationManager manager = owner.getSystemService(NotificationManager.class);
        boolean channel = manager != null && manager.areNotificationsEnabled()
                && manager.getNotificationChannel(CHANNEL) != null;
        Intent intent = new Intent(channel ? Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS
                : Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, owner.getPackageName());
        if (channel) intent.putExtra(Settings.EXTRA_CHANNEL_ID, CHANNEL);
        if (intent.resolveActivity(owner.getPackageManager()) == null)
            intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + owner.getPackageName()));
        owner.startActivity(intent);
    }

    static void clear(Context c) {
        try { c.getSystemService(NotificationManager.class).cancel(ID); }
        catch (RuntimeException ignored) { /* Notifications never control updating. */ }
    }

    // Foreground callers run on the UI thread. Background workers cannot show a toast.
    static boolean show(Context c, String version, boolean foreground) {
        boolean tr = LibraryBridge.turkish();
        String title = "X8 Monitor " + version + (tr ? " hazır" : " ready");
        if (Updates.publicFeed(c)) {
            if (!foreground) return false;
            title += tr ? " · Güncellemeler’i açın" : " · Open App updates";
        } else if (allowed(c)) {
            try {
                NotificationManager manager = c.getSystemService(NotificationManager.class);
                NotificationChannel ch = new NotificationChannel(CHANNEL,
                        tr ? "Uygulama güncellemeleri" : "App updates", NotificationManager.IMPORTANCE_LOW);
                ch.setSound(null, null);
                ch.enableVibration(false);
                ch.setShowBadge(false);
                manager.createNotificationChannel(ch);
                Intent open = new Intent(c, MainActivity.class).setAction(OPEN)
                        .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                PendingIntent action = PendingIntent.getActivity(c, ID, open, PendingIntent.FLAG_IMMUTABLE
                        | PendingIntent.FLAG_UPDATE_CURRENT);
                manager.notify(ID, new Notification.Builder(c, CHANNEL)
                        .setSmallIcon(R.drawable.ic_meter).setContentTitle(title)
                        .setContentText(tr ? "Doğrulanmış güncellemeyi görüntüle" : "View verified update")
                        .setOnlyAlertOnce(true).setAutoCancel(true).setContentIntent(action)
                        .setVisibility(Notification.VISIBILITY_PRIVATE).build());
                return true;
            } catch (RuntimeException ignored) { /* Fall back only while visible. */ }
        }
        if (!foreground) return false;
        try {
            Toast.makeText(c, title, Toast.LENGTH_LONG).show();
            return true;
        } catch (RuntimeException unavailable) { return false; }
    }
}
