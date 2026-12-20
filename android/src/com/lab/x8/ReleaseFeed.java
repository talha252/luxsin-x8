package com.lab.x8;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InterruptedIOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Map;
import static java.nio.charset.StandardCharsets.UTF_8;

/** The feed identifies bytes. UpdateInstaller independently checks Android's signing identity. */
final class ReleaseFeed {
    static final String PUBLIC_ID = "com.talha252.x8monitor";
    private static final String RELEASES = "https://github.com/talha252/luxsin-x8/releases/";
    private static final String INDEX = "X8-Monitor.json";
    // The numeric path component is the immutable GitHub repository ID.
    private static final String CDN =
            "https://release-assets.githubusercontent.com/github-production-release-asset/1501381577/";
    private static final String ROOT =
            "https://api.github.com/repos/talha252/luxsin-x8/contents/distribution/android/";
    private static final int META_MAX = 16 * 1024, APK_MAX = 16 * 1024 * 1024;
    private final boolean publicRelease;
    final int versionCode, size;
    final String versionName, notes, sha256, raw;

    static final class AccessException extends IOException {
        private static final long serialVersionUID = 1L;
    }
    static final class InvalidException extends IOException {
        private static final long serialVersionUID = 1L;
    }

    private ReleaseFeed(String json, Map<?,?> data, boolean publicRelease) throws InvalidException {
        this.publicRelease = publicRelease;
        raw = json;
        if (data.size() != 7 || !Long.valueOf(1).equals(data.get("schema"))
                || !(publicRelease ? PUBLIC_ID : "com.lab.x8").equals(data.get("package"))) throw new InvalidException();
        versionCode = positive(data.get("versionCode"), 2100000000);
        size = positive(data.get("size"), APK_MAX);
        versionName = string(data.get("versionName"));
        sha256 = string(data.get("sha256"));
        notes = string(data.get("notes"));
        // Only a dotted numeric version is interpolated into a fixed file name.
        if (!versionName.matches("(?:0|[1-9][0-9]{0,8})(?:\\.(?:0|[1-9][0-9]{0,8})){2}")
                || !sha256.matches("[a-f0-9]{64}")
                || notes.trim().isEmpty() || notes.length() > 1024
                || !notes.matches("[^\\p{Cc}\\p{Zl}\\p{Zp}\\u202a-\\u202e\\u2066-\\u2069]+"))
            throw new InvalidException();
    }

    private static int positive(Object value, int limit) throws InvalidException {
        if (!(value instanceof Long) || (Long)value < 1 || (Long)value > limit)
            throw new InvalidException();
        return ((Long)value).intValue();
    }

    private static String string(Object value) throws InvalidException {
        if (!(value instanceof String)) throw new InvalidException();
        return (String)value;
    }

    static ReleaseFeed parse(String rawJson) throws IOException {
        return parse(rawJson, false);
    }

    static ReleaseFeed parse(String rawJson, boolean publicRelease) throws IOException {
        if (rawJson == null || rawJson.length() > META_MAX || rawJson.getBytes(UTF_8).length > META_MAX)
            throw new InvalidException();
        try {
            Object root = Json.parse(rawJson);
            if (!(root instanceof Map)) throw new InvalidException();
            return new ReleaseFeed(rawJson, (Map<?,?>)root, publicRelease);
        } catch (IllegalArgumentException malformed) {
            throw new InvalidException();
        }
    }

    static ReleaseFeed latest(String token) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        fetch(token, "stable.json", out, META_MAX, false);
        return decode(out, false);
    }

    static ReleaseFeed latestPublic() throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        String tag = fetchPublic(null, out, META_MAX);
        ReleaseFeed result = decode(out, true);
        if (tag != null && !tag.equals(result.versionName)) throw new InvalidException();
        return result;
    }

    private static ReleaseFeed decode(ByteArrayOutputStream out, boolean publicRelease) throws IOException {
        try {
            return parse(UTF_8.newDecoder().decode(ByteBuffer.wrap(out.toByteArray())).toString(), publicRelease);
        } catch (CharacterCodingException malformed) {
            throw new InvalidException();
        }
    }

    /** dest is an app-private, disposable candidate. Only the caller promotes it after signer checks. */
    void download(String token, File dest) throws IOException {
        boolean complete = false;
        try {
            try (FileOutputStream out = new FileOutputStream(dest)) {
                if (publicRelease) {
                    if (token != null) throw new AccessException();
                    fetchPublic(versionName, out, size);
                } else {
                    fetch(token, "X8-Monitor-v" + versionName + ".apk", out, size, true);
                }
                out.getFD().sync();
            }
            verifyBytes(dest);
            complete = true;
        } finally {
            if (!complete && dest.isFile()) dest.delete();
        }
    }

    void verifyBytes(File file) throws IOException {
        if (file == null || !file.isFile() || file.length() != size) throw new InvalidException();
        try (FileInputStream input = new FileInputStream(file)) { verifyStream(input); }
    }

    // Also verify the exact bytes handed to Android's PackageInstaller session.
    void verifyStream(InputStream input) throws IOException {
        MessageDigest digest;
        try {
            digest = MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException unavailable) {
            throw new InvalidException();
        }
        int total = 0;
        byte[] buffer = new byte[16384];
        for (int n; (n = input.read(buffer)) != -1;) {
            if (n > size - total) throw new InvalidException();
            digest.update(buffer, 0, n);
            total += n;
        }
        StringBuilder hex = new StringBuilder(64);
        for (byte b : digest.digest()) {
            hex.append(Character.forDigit((b & 0xff) >>> 4, 16));
            hex.append(Character.forDigit(b & 15, 16));
        }
        if (total != size || !sha256.contentEquals(hex)) throw new InvalidException();
    }

    private static void fetch(String token, String name, OutputStream out, int limit, boolean exact)
            throws IOException {
        if (token == null || !token.matches("github_pat_[A-Za-z0-9_]{16,240}")) throw new AccessException();
        long started = System.nanoTime();
        URL url = new URL(ROOT + name + "?ref=main");
        HttpURLConnection c = (HttpURLConnection)url.openConnection(Proxy.NO_PROXY);
        try {
            c.setInstanceFollowRedirects(false);
            c.setUseCaches(false);
            c.setRequestMethod("GET");
            c.setConnectTimeout(7000);
            c.setReadTimeout(10000);
            c.setRequestProperty("User-Agent", "X8-Monitor-Android");
            c.setRequestProperty("Accept", "application/vnd.github.raw+json");
            c.setRequestProperty("Accept-Encoding", "identity");
            c.setRequestProperty("Cache-Control", "no-store");
            c.setRequestProperty("Authorization", "Bearer " + token);
            if (Thread.currentThread().isInterrupted()) throw new InterruptedIOException();
            int code = c.getResponseCode();
            copy(c, code, out, limit, exact, started);
        } finally {
            c.disconnect();
        }
    }

    /** Follow only latest -> version in this repo -> this repo's asset storage.
     *  Neither the manifest nor the web UI can supply a URL. Never send credentials. */
    private static String fetchPublic(String version, OutputStream out, int limit) throws IOException {
        boolean index = version == null;
        String target = RELEASES + (index ? "latest/download/" + INDEX
                : "download/v" + version + "/X8-Monitor-v" + version + ".apk");
        String tag = null;
        long started = System.nanoTime();
        for (int hop = 0; hop <= 2; hop++) {
            HttpURLConnection c = (HttpURLConnection)new URL(target).openConnection(Proxy.NO_PROXY);
            try {
                c.setInstanceFollowRedirects(false);
                c.setUseCaches(false);
                c.setRequestMethod("GET");
                c.setConnectTimeout(7000);
                c.setReadTimeout(10000);
                c.setRequestProperty("User-Agent", "X8-Monitor-Android");
                c.setRequestProperty("Accept-Encoding", "identity");
                c.setRequestProperty("Cache-Control", "no-store");
                if (Thread.currentThread().isInterrupted()) throw new InterruptedIOException();
                int code = c.getResponseCode();
                if (code != 301 && code != 302 && code != 303 && code != 307 && code != 308) {
                    copy(c, code, out, limit, !index, started);
                    return tag;
                }
                String location = c.getHeaderField("Location");
                if (location == null || location.length() > 8192 || target.startsWith(CDN))
                    throw new InvalidException();
                if (index && hop == 0 && location.startsWith(RELEASES + "download/v")
                        && location.endsWith("/" + INDEX)) {
                    String versionPath = location.substring((RELEASES + "download/v").length());
                    tag = versionPath.substring(0, versionPath.length() - INDEX.length() - 1);
                    if (!tag.matches("[0-9]{1,9}\\.[0-9]{1,9}\\.[0-9]{1,9}")) throw new InvalidException();
                } else if (!location.startsWith(CDN)
                        || !location.substring(CDN.length()).matches("[a-fA-F0-9-]{36}(?:\\?[^#\\s\\\\]+)?")) {
                    throw new InvalidException();
                }
                target = location;
            } finally {
                c.disconnect();
            }
        }
        throw new InvalidException();
    }

    private static void copy(HttpURLConnection c, int code, OutputStream out, int limit,
            boolean exact, long started) throws IOException {
        if (code == 401 || code == 403 || code == 404) throw new AccessException();
        if (code != HttpURLConnection.HTTP_OK) throw new IOException();
        String encoding = c.getContentEncoding();
        long length = c.getContentLengthLong();
        if ((encoding != null && !"identity".equalsIgnoreCase(encoding))
                || length > limit || (exact && length >= 0 && length != limit))
            throw new InvalidException();
        int total = 0;
        byte[] buffer = new byte[16384];
        try (InputStream input = c.getInputStream()) {
            while (true) {
                if (Thread.currentThread().isInterrupted() || System.nanoTime() - started > 45000000000L)
                    throw new InterruptedIOException();
                int n = input.read(buffer, 0, Math.min(buffer.length, limit - total + 1));
                if (n == -1) break;
                if (n <= 0 || n > limit - total) throw new InvalidException();
                out.write(buffer, 0, n);
                total += n;
            }
        }
        if ((exact && total != limit) || (length >= 0 && total != length)) throw new InvalidException();
    }
}
