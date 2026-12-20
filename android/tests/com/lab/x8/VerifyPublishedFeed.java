package com.lab.x8;

import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.URL;
import java.net.URLConnection;
import java.net.URLStreamHandler;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

/**
 * Offline replay of a private repository snapshot. Run in a fresh JVM:
 * VerifyPublishedFeed DIRECTORY [EXPECTED_VERSION EXPECTED_CODE].
 * ReleaseFeed performs the real parsing, download and SHA-256 checks.
 * Android credentials, scheduling and package installation are outside this test.
 */
public final class VerifyPublishedFeed extends URLStreamHandler {
    private static final String ROOT =
            "https://api.github.com/repos/talha252/luxsin-x8/contents/distribution/android/";
    private static final String TOKEN = "github_pat_" + "offline_fixture_value";
    private final Path directory;
    private String expected = "stable.json";
    private int requests;

    private VerifyPublishedFeed(Path directory) { this.directory = directory; }

    private static void check(boolean condition, String reason) {
        if (!condition) throw new AssertionError(reason);
    }

    @Override protected URLConnection openConnection(URL url) {
        throw new AssertionError("Unexpected transport");
    }

    @Override protected URLConnection openConnection(URL url, Proxy proxy) throws IOException {
        check(proxy == Proxy.NO_PROXY && url.toString().equals(ROOT + expected + "?ref=main"),
                "Unexpected repository, branch or filename");
        final Path source = directory.resolve(expected);
        final long size = Files.size(source);
        requests++;
        return new HttpURLConnection(url) {
            @Override public void connect() { throw new AssertionError("No network permitted"); }
            @Override public void disconnect() {}
            @Override public boolean usingProxy() { return false; }
            @Override public String getContentEncoding() { return null; }
            @Override public long getContentLengthLong() { return size; }
            @Override public int getResponseCode() {
                check("GET".equals(getRequestMethod()) && !getInstanceFollowRedirects() && !getUseCaches(),
                        "Unexpected request options");
                check(("Bearer " + TOKEN).equals(getRequestProperty("Authorization")) &&
                        "application/vnd.github.raw+json".equals(getRequestProperty("Accept")) &&
                        "identity".equals(getRequestProperty("Accept-Encoding")), "Unexpected headers");
                return HTTP_OK;
            }
            @Override public InputStream getInputStream() throws IOException {
                return Files.newInputStream(source);
            }
        };
    }

    public static void main(String[] args) throws IOException {
        if (args.length != 1 && args.length != 3)
            throw new IllegalArgumentException("DIRECTORY [EXPECTED_VERSION EXPECTED_CODE]");
        VerifyPublishedFeed local = new VerifyPublishedFeed(Paths.get(args[0]));
        URL.setURLStreamHandlerFactory(scheme -> {
            check("https".equals(scheme), "Unexpected URL scheme");
            return local;
        });
        ReleaseFeed feed = ReleaseFeed.latest(TOKEN);
        if (args.length == 3)
            check(feed.versionName.equals(args[1]) && feed.versionCode == Integer.parseInt(args[2]),
                    "Published version differs from expected release");
        local.expected = "X8-Monitor-v" + feed.versionName + ".apk";
        Path candidate = Files.createTempFile("x8-verify-", ".apk");
        try {
            feed.download(TOKEN, candidate.toFile());
            check(local.requests == 2, "Expected one manifest request and one APK request");
            System.out.println("PASS main/stable.json -> " + local.expected + " code=" + feed.versionCode
                    + " bytes=" + feed.size + " sha256=" + feed.sha256);
        } finally {
            Files.deleteIfExists(candidate);
        }
        // Mirror the installed-version branch of Updates.check, which requires Android.
        for (int code : new int[]{1100, 1200, 1300, 1400, 1500, 1600, 1700, 1701, 1702, 1703, 1800, 1801, 1900, 2000, 2100, 2200, 2300, 2301, 2302, 2303, 2400, 2401, 2500, 2600, 2700}) {
            String state = feed.versionCode > code ? "update available" :
                    feed.versionCode == code ? "current" : "installed newer";
            System.out.println("Installed 0." + code / 100 + "." + code % 100 + " (" + code + ") -> " + state);
        }
    }
}
