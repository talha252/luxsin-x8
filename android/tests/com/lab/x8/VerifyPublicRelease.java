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

/** Replay a public release offline with the production index parser, redirect checks and digest.
 *  Run in a fresh JVM with DIRECTORY VERSION CODE, using the downloaded JSON and APK there.
 *  Explicit --live VERSION CODE SHA256 exercises the published URLs on a networked host. */
public final class VerifyPublicRelease extends URLStreamHandler {
    static final String ROOT = "https://github.com/talha252/luxsin-x8/releases/";
    static final String CDN = "https://release-assets.githubusercontent.com/github-production-release-asset/"
            + "1501381577/12345678-1234-1234-1234-123456789abc?fixture=true&value=1%2B2";
    private final Path directory;
    final String version;
    private final String apk;
    int step;
    String indexRedirect, assetRedirect = CDN;
    boolean loop;

    VerifyPublicRelease(Path directory, String version) {
        this.directory = directory;
        this.version = version;
        this.apk = "X8-Monitor-v" + version + ".apk";
        this.indexRedirect = ROOT + "download/v" + version + "/X8-Monitor.json";
    }

    @Override protected URLConnection openConnection(URL url) {
        throw new AssertionError("Unexpected transport");
    }

    @Override protected URLConnection openConnection(URL url, Proxy proxy) throws IOException {
        int request = step++;
        String expected;
        String redirect;
        switch (request) {
            case 0:
                expected = ROOT + "latest/download/X8-Monitor.json";
                redirect = indexRedirect;
                break;
            case 1:
                expected = indexRedirect;
                redirect = assetRedirect;
                break;
            case 2:
                expected = CDN;
                redirect = loop ? CDN : null;
                break;
            case 3:
                expected = ROOT + "download/v" + version + "/" + apk;
                redirect = assetRedirect;
                break;
            case 4:
                expected = CDN;
                redirect = null;
                break;
            default: throw new AssertionError("Unexpected request");
        }
        if (proxy != Proxy.NO_PROXY || !url.toExternalForm().equals(expected))
            throw new AssertionError("Unexpected destination");
        Path file = directory.resolve(request < 3 ? "X8-Monitor.json" : apk);
        long size = Files.size(file);
        return new HttpURLConnection(url) {
            @Override public void connect() { throw new AssertionError("Unexpected connection"); }
            @Override public boolean usingProxy() { return false; }
            @Override public void disconnect() {}
            @Override public int getResponseCode() {
                if (!"GET".equals(getRequestMethod()) || getInstanceFollowRedirects() || getUseCaches()
                        || getRequestProperty("Authorization") != null || getRequestProperty("Cookie") != null
                        || !"identity".equals(getRequestProperty("Accept-Encoding")))
                    throw new AssertionError("Unexpected public request options");
                return redirect == null ? 200 : 302;
            }
            @Override public String getHeaderField(String name) {
                return "Location".equalsIgnoreCase(name) ? redirect : null;
            }
            @Override public long getContentLengthLong() { return size; }
            @Override public InputStream getInputStream() throws IOException {
                if (redirect != null) throw new AssertionError("Unexpected redirect body");
                return Files.newInputStream(file);
            }
        };
    }

    void intercept() {
        URL.setURLStreamHandlerFactory(protocol -> {
            if (!protocol.equals("https")) throw new AssertionError("Expected HTTPS only");
            return this;
        });
    }

    public static void main(String[] args) throws IOException {
        boolean live = args.length == 4 && "--live".equals(args[0]) && args[3].matches("[0-9a-f]{64}");
        if (!live && args.length != 3)
            throw new IllegalArgumentException("DIRECTORY VERSION CODE or --live VERSION CODE SHA256");
        VerifyPublicRelease mock = live ? null : new VerifyPublicRelease(Path.of(args[0]), args[1]);
        if (!live) mock.intercept();
        ReleaseFeed release = ReleaseFeed.latestPublic();
        if (!release.versionName.equals(args[1]) || release.versionCode != Integer.parseInt(args[2]))
            throw new AssertionError("Unexpected release version");
        if (live && !release.sha256.equals(args[3])) throw new AssertionError("Unexpected public digest");
        Path temporary = Files.createTempFile("x8-public-", ".apk");
        try {
            release.download(null, temporary.toFile());
            if (!live && mock.step != 5) throw new AssertionError("Expected five requests");
            System.out.println((live ? "PASS live index and APK " : "PASS public index and APK replay ") + release.versionName + " code="
                    + release.versionCode + " bytes=" + release.size + " sha256=" + release.sha256);
        } finally {
            Files.deleteIfExists(temporary);
        }
    }
}
