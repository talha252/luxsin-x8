package com.lab.x8;

import android.app.Activity;
import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.pm.Signature;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.util.Base64;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Pattern;

/** A one-use handoff from the verification worker to the system installer. */
@SuppressWarnings("deprecation")
final class UpdateInstaller {
    private static final String READY = "updates/ready.apk";
    private static final String MIME = "application/vnd.android.package-archive";
    private static final AtomicReference<Uri> approved = new AtomicReference<>();

    private UpdateInstaller() {}

    private static long code(PackageInfo info) {
        return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
    }

    // X8 Monitor uses one signer. A rotated key needs a separate migration.
    private static Signature signer(PackageInfo info) throws IOException {
        Signature[] certs;
        if (Build.VERSION.SDK_INT >= 28) {
            if (info.signingInfo == null || info.signingInfo.hasMultipleSigners())
                throw new IOException("Expected one APK signer");
            certs = info.signingInfo.getSigningCertificateHistory();
        } else {
            certs = info.signatures;
            if (certs != null && certs.length != 1) throw new IOException("Expected one APK signer");
        }
        if (certs == null || certs.length == 0 || certs[certs.length - 1] == null)
            throw new IOException("Missing APK signer");
        return certs[certs.length - 1];
    }

    // Only the fixed private path is shareable. Download candidates may be
    // inspected before promotion, but cannot authorize an installation.
    private static File ready(Context app) throws IOException {
        File file = new File(app.getFilesDir().getCanonicalFile(), READY);
        if (!file.equals(file.getCanonicalFile())) throw new IOException("Invalid update path");
        return file;
    }

    private static String authority(Context app) {
        return app.getPackageName() + ".updates";
    }

    private static Uri contentUri(Context app, FileInputStream input) throws IOException {
        MessageDigest hash;
        try {
            hash = MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException unavailable) {
            throw new IOException("Missing digest algorithm", unavailable);
        }
        byte[] buffer = new byte[32768];
        for (int n; (n = input.read(buffer)) != -1;) hash.update(buffer, 0, n);
        String id = Base64.encodeToString(hash.digest(),
                Base64.NO_PADDING | Base64.NO_WRAP | Base64.URL_SAFE);
        return new Uri.Builder().scheme("content").authority(authority(app))
                .appendPath(id).appendPath("X8-Monitor.apk").build();
    }

    /** Run on a worker, again on ready.apk immediately before a requested install. */
    static synchronized void verify(Context app, File apk, int expectedCode, String expectedName)
            throws IOException {
        try {
            boolean staged = new File(app.getFilesDir(), READY).equals(apk);
            if (staged) approved.set(null);
            if (apk == null || !apk.isFile() || apk.length() == 0 || expectedCode <= 0
                    || expectedName == null || expectedName.trim().isEmpty())
                throw new IOException("Incomplete update");
            Uri before = null;
            if (staged) {
                try (FileInputStream input = new FileInputStream(ready(app))) {
                    before = contentUri(app, input);
                }
            }
            PackageManager pm = app.getPackageManager();
            int flags = Build.VERSION.SDK_INT >= 28
                    ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
            PackageInfo installed = pm.getPackageInfo(app.getPackageName(), flags);
            PackageInfo update = pm.getPackageArchiveInfo(apk.getAbsolutePath(), flags);
            if (update == null || !app.getPackageName().equals(update.packageName)
                    || update.applicationInfo == null
                    || update.applicationInfo.minSdkVersion > Build.VERSION.SDK_INT
                    || code(update) != expectedCode || code(update) <= code(installed)
                    || !expectedName.equals(update.versionName))
                throw new IOException("Incompatible APK or unexpected version");
            if (!signer(installed).equals(signer(update))) throw new IOException("Signer mismatch");
            if (staged) {
                try (FileInputStream input = new FileInputStream(ready(app))) {
                    if (!before.equals(contentUri(app, input))) throw new IOException("Update changed");
                }
                approved.set(before);
            }
        } catch (PackageManager.NameNotFoundException | RuntimeException invalid) {
            throw new IOException("Cannot verify update", invalid);
        }
    }

    /** Foreground fallback for Android 8–11 or an explicit manual retry. */
    static void install(Activity activity, File apk) throws IOException {
        Uri uri = approved.getAndSet(null);
        try {
            PackageManager pm = activity.getPackageManager();
            if (uri == null || !new File(activity.getFilesDir(), READY).equals(apk)
                    || activity.isFinishing() || activity.isDestroyed()
                    || !Updates.allowed(activity)) throw new IOException("Install unavailable");
            Intent intent = new Intent(Intent.ACTION_INSTALL_PACKAGE)
                    .setDataAndType(uri, MIME).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            ResolveInfo target = pm.resolveActivity(intent,
                    PackageManager.MATCH_SYSTEM_ONLY | PackageManager.MATCH_DEFAULT_ONLY);
            if (target == null || target.activityInfo == null || !target.activityInfo.exported)
                throw new IOException("No system installer");
            intent.setClassName(target.activityInfo.packageName, target.activityInfo.name);
            activity.startActivity(intent);
        } catch (RuntimeException blocked) {
            throw new IOException("System installer unavailable", blocked);
        }
    }

    /** No caller-supplied filesystem paths, writable descriptors or persistent grants. */
    public static final class ApkProvider extends ContentProvider {
        @Override public boolean onCreate() { return true; }

        private boolean valid(Uri uri) {
            return uri != null && uri.toString().matches(
                    "content://" + Pattern.quote(authority(getContext())) + "/[A-Za-z0-9_-]{43}/X8-Monitor\\.apk");
        }

        @Override public String getType(Uri uri) { return valid(uri) ? MIME : null; }

        @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
            if (!"r".equals(mode) || !valid(uri)) throw new FileNotFoundException();
            try (FileInputStream input = new FileInputStream(ready(getContext()))) {
                if (!uri.equals(contentUri(getContext(), input))) throw new FileNotFoundException();
                // Share the same read-only descriptor we hashed. An atomic replacement
                // of ready.apk cannot substitute a different file in this grant.
                input.getChannel().position(0);
                return ParcelFileDescriptor.dup(input.getFD());
            } catch (IOException unavailable) {
                throw new FileNotFoundException("Update unavailable");
            }
        }

        @Override public Cursor query(Uri uri, String[] projection, String selection,
                String[] args, String order) {
            if (!valid(uri)) return null;
            if (projection == null) projection = new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
            ArrayList<String> columns = new ArrayList<>();
            ArrayList<Object> values = new ArrayList<>();
            for (String key : projection) {
                if (OpenableColumns.DISPLAY_NAME.equals(key)) values.add("X8-Monitor.apk");
                else if (OpenableColumns.SIZE.equals(key)) {
                    try { values.add(ready(getContext()).length()); }
                    catch (IOException missing) { return null; }
                } else continue;
                columns.add(key);
            }
            MatrixCursor cursor = new MatrixCursor(columns.toArray(new String[0]), 1);
            cursor.addRow(values);
            return cursor;
        }

        @Override public Uri insert(Uri uri, ContentValues values) { throw new UnsupportedOperationException(); }
        @Override public int update(Uri uri, ContentValues values, String where, String[] args) {
            throw new UnsupportedOperationException();
        }
        @Override public int delete(Uri uri, String where, String[] args) { throw new UnsupportedOperationException(); }
    }
}
