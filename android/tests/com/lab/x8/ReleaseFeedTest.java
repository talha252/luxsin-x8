package com.lab.x8;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.InterruptedIOException;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.URL;
import java.net.URLConnection;
import java.net.URLStreamHandler;
import java.nio.file.Files;
import java.util.Arrays;
import static java.nio.charset.StandardCharsets.UTF_8;
import static com.lab.x8.ReleaseFeed.AccessException;
import static com.lab.x8.ReleaseFeed.InvalidException;

/** Run as a standalone JVM. Every URL, including the production destination, is intercepted. */
public final class ReleaseFeedTest {
    private static final String TOKEN = "github_pat_" + "offline_fixture_value";
    private static final String SHA = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
    private static final String JSON = "{\"schema\":1,\"package\":\"com.lab.x8\",\"versionCode\":1000,"
            + "\"versionName\":\"0.10.0\",\"size\":3,\"sha256\":\"" + SHA + "\",\"notes\":\"Yeni sürüm\"}";
    private static final String ROOT =
            "https://api.github.com/repos/talha252/luxsin-x8/contents/distribution/android/";
    private static int checks;

    private static void check(boolean ok) {
        if (!ok) throw new AssertionError("Check " + (checks + 1));
        checks++;
    }

    private interface Call { void run() throws IOException; }

    private static void rejects(Class<? extends IOException> kind, Call call) throws IOException {
        try {
            call.run();
            throw new AssertionError("Unexpected acceptance at check " + (checks + 1));
        } catch (IOException expected) {
            check(expected.getClass() == kind && !expected.toString().contains(TOKEN));
        }
    }

    private static final class Fake extends HttpURLConnection {
        byte[] body = JSON.getBytes(UTF_8);
        long declared = -1;
        int status = 200;
        String encoding;
        boolean closed, read;

        Fake() throws Exception { super(new URL("https://example.invalid/")); }
        @Override public void connect() { throw new AssertionError("Network forbidden"); }
        @Override public boolean usingProxy() { return false; }
        @Override public void disconnect() { closed = true; }
        @Override public long getContentLengthLong() { return declared; }
        @Override public String getContentEncoding() { return encoding; }
        @Override public int getResponseCode() {
            check(!getInstanceFollowRedirects() && !getUseCaches() && getRequestMethod().equals("GET"));
            check(getReadTimeout() > 0 && getConnectTimeout() > 0);
            check("identity".equals(getRequestProperty("Accept-Encoding")));
            check("application/vnd.github.raw+json".equals(getRequestProperty("Accept")));
            check(("Bearer " + TOKEN).equals(getRequestProperty("Authorization")));
            return status;
        }
        @Override public InputStream getInputStream() {
            check(status == 200);
            read = true;
            return new ByteArrayInputStream(body);
        }
    }

    private static final class Fixture extends URLStreamHandler {
        final Fake response;
        String path;
        int connections;
        Fixture(Fake response) { this.response = response; }
        @Override protected URLConnection openConnection(URL url) {
            throw new AssertionError("Proxy bypass missing");
        }
        @Override protected URLConnection openConnection(URL url, Proxy proxy) {
            check(proxy == Proxy.NO_PROXY && url.toString().equals(ROOT + path + "?ref=main"));
            connections++;
            response.closed = response.read = false;
            return response;
        }
    }

    private static void schema() throws IOException {
        ReleaseFeed feed = ReleaseFeed.parse(JSON);
        check(feed.raw.equals(JSON) && feed.versionCode == 1000 && feed.versionName.equals("0.10.0")
                && feed.sha256.equals(SHA) && feed.notes.equals("Yeni sürüm") && feed.size == 3);
        for (String json : new String[]{ null, "", "{}", "[]", "false", JSON + "null",
                JSON.replace("{", "{\"schema\":1,"), JSON.replace("{", "{\"url\":\"external\","),
                JSON.replace("com.lab.x8", "com.lab.x9"), JSON.replace("schema\":1", "schema\":2"),
                JSON.replace("1000","1e3"), JSON.replace("1000","1000.0"), JSON.replace("1000","0"),
                JSON.replace("1000","-1"), JSON.replace("1000","2100000001"),
                JSON.replace("1000","\"1000\""), JSON.replace("1000","true"),
                JSON.replace(":3,",":16777217,"), JSON.replace(":3,",":0,"),
                JSON.replace(SHA,SHA.toUpperCase(java.util.Locale.ROOT)), JSON.replace(SHA,SHA.substring(1)),
                JSON.replace("0.10.0","../next"), JSON.replace("0.10.0","0.10.0?ref=x"),
                JSON.replace("0.10.0","0.01.0"), JSON.replace("Yeni sürüm"," "),
                JSON.replace("Yeni sürüm","two\\nlines"), JSON.replace("Yeni sürüm","\\u202ex"),
                JSON.replace("Yeni sürüm",new String(new char[1025]).replace('\0','x')),
                JSON + new String(new char[16384]).replace('\0',' ') })
            rejects(InvalidException.class, () -> ReleaseFeed.parse(json));
        check(ReleaseFeed.parse(JSON.replace(":3,",":16777216,")).size == 16777216);
    }

    public static void main(String[] args) throws Exception {
        schema();
        Fake f = new Fake();
        Fixture fixture = new Fixture(f);
        URL.setURLStreamHandlerFactory(scheme -> {
            if (!scheme.equals("https")) throw new AssertionError("Unexpected scheme");
            return fixture;
        });
        fixture.path = "stable.json";
        for (String token : new String[]{null, "", "ghp_other", TOKEN + "\r\nHeader: x"})
            rejects(AccessException.class, () -> ReleaseFeed.latest(token));
        check(fixture.connections == 0);
        ReleaseFeed feed = ReleaseFeed.latest(TOKEN);
        check(f.closed && f.read && feed.raw.equals(JSON));
        for (int status : new int[]{401, 403, 404, 206, 301, 302, 307, 308, 429, 500}) {
            f.status = status;
            rejects(status == 401 || status == 403 || status == 404 ? AccessException.class : IOException.class,
                    () -> ReleaseFeed.latest(TOKEN));
            check(f.closed && !f.read);
        }
        f.status = 200;
        f.declared = 16385;
        rejects(InvalidException.class, () -> ReleaseFeed.latest(TOKEN));
        check(f.closed && !f.read);
        f.declared = 123;
        rejects(InvalidException.class, () -> ReleaseFeed.latest(TOKEN));
        f.declared = -1;
        f.body = new byte[16385];
        rejects(InvalidException.class, () -> ReleaseFeed.latest(TOKEN));
        f.body = JSON.getBytes(UTF_8);
        f.body[f.body.length - 3] = (byte)0xff;
        rejects(InvalidException.class, () -> ReleaseFeed.latest(TOKEN));
        f.encoding = "gzip";
        rejects(InvalidException.class, () -> ReleaseFeed.latest(TOKEN));
        check(f.closed && !f.read);
        f.encoding = "identity";
        fixture.path = "X8-Monitor-v0.10.0.apk";
        File dest = Files.createTempFile("x8-feed-", ".apk").toFile();
        try {
            f.body = "abc".getBytes(UTF_8);
            f.declared = 3;
            feed.download(TOKEN, dest);
            check(f.closed && f.read && Arrays.equals(f.body, Files.readAllBytes(dest.toPath())));
            feed.verifyBytes(dest);
            Files.write(dest.toPath(), "abd".getBytes(UTF_8));
            rejects(InvalidException.class, () -> feed.verifyBytes(dest));
            f.declared = 4;
            rejects(InvalidException.class, () -> feed.download(TOKEN, dest));
            check(f.closed && !f.read && !dest.exists());
            f.declared = -1;
            for (String damaged : new String[]{"", "ab", "abd", "abcd"}) {
                f.body = damaged.getBytes(UTF_8);
                rejects(InvalidException.class, () -> feed.download(TOKEN, dest));
                check(f.closed && f.read && !dest.exists());
            }
            f.status = 404;
            rejects(AccessException.class, () -> feed.download(TOKEN, dest));
            check(f.closed && !f.read && !dest.exists());
            Thread.currentThread().interrupt();
            try {
                rejects(InterruptedIOException.class, () -> feed.download(TOKEN, dest));
            } finally {
                Thread.interrupted();
            }
            check(f.closed && !f.read && !dest.exists());
        } finally {
            Files.deleteIfExists(dest.toPath());
        }
        System.out.println("PASS " + checks + " release feed assertions. Strict manifest, fixed URLs, "
                + "credential boundaries, byte limits, SHA-256, interruption and cleanup. Zero live requests.");
    }
}
