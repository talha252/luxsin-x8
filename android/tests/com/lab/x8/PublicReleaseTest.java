package com.lab.x8;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import static com.lab.x8.VerifyPublicRelease.CDN;
import static com.lab.x8.VerifyPublicRelease.ROOT;

public final class PublicReleaseTest {
    private static final String MANIFEST = "{\"schema\":1,\"package\":\"com.talha252.x8monitor\","
            + "\"versionCode\":2601,\"versionName\":\"0.26.1\",\"size\":3,\"notes\":\"Test\","
            + "\"sha256\":\"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad\"}";
    private interface Call { void run() throws IOException; }

    private static void reject(Call call) throws IOException {
        try { call.run(); }
        catch (ReleaseFeed.InvalidException expected) { return; }
        throw new AssertionError("Accepted invalid release");
    }

    public static void main(String[] args) throws IOException {
        Path root = Files.createTempDirectory("x8-public-");
        Path index = root.resolve("X8-Monitor.json");
        Path apk = root.resolve("X8-Monitor-v0.26.1.apk");
        Path downloaded = root.resolve("downloaded.apk");
        try {
            Files.writeString(index, MANIFEST);
            Files.writeString(apk, "abc");
            VerifyPublicRelease mock = new VerifyPublicRelease(root, "0.26.1");
            mock.intercept();
            ReleaseFeed release = ReleaseFeed.latestPublic();
            release.download(null, downloaded.toFile());
            if (mock.step != 5 || !Files.readString(downloaded).equals("abc"))
                throw new AssertionError("Public release transfer");
            reject(() -> ReleaseFeed.parse(MANIFEST));
            reject(() -> ReleaseFeed.parse(MANIFEST.replace(ReleaseFeed.PUBLIC_ID, "com.lab.x8"), true));
            reject(() -> ReleaseFeed.parse(MANIFEST.replace("{", "{\"url\":\"external\","), true));
            String valid = mock.indexRedirect;
            for (String redirect : new String[]{
                    "http://github.com/talha252/luxsin-x8/releases/download/v0.26.1/X8-Monitor.json",
                    valid.replace("talha252", "other"), valid.replace("github.com", "github.com.example"),
                    valid.replace("github.com", "github.com@example.invalid"),
                    valid.replace("0.26.1", "../../other"), valid + "?unexpected", ROOT + "latest",
                    "https://example.invalid/"}) {
                mock.indexRedirect = redirect;
                mock.step = 0;
                reject(ReleaseFeed::latestPublic);
                if (mock.step != 1) throw new AssertionError("Unexpected first hop");
            }
            mock.indexRedirect = valid.replace("0.26.1", "0.26.2");
            mock.step = 0;
            reject(ReleaseFeed::latestPublic); // Tag disagrees with the downloaded version.
            mock.indexRedirect = valid;
            for (String redirect : new String[]{CDN.replace("1501381577", "1337"),
                    CDN.replace("githubusercontent.com", "githubusercontent.com.invalid"),
                    CDN.replace("https:", "http:"), CDN.replace("?fixture", "/../other?fixture"),
                    CDN + "#fragment", valid, "https://example.invalid/"}) {
                mock.step = 0;
                mock.assetRedirect = redirect;
                reject(ReleaseFeed::latestPublic);
                if (mock.step != 2) throw new AssertionError("Unexpected asset hop");
                mock.step = 3;
                reject(() -> release.download(null, downloaded.toFile()));
                if (mock.step != 4 || Files.exists(downloaded)) throw new AssertionError("APK redirect");
            }
            mock.assetRedirect = CDN;
            mock.step = 0;
            mock.loop = true;
            reject(ReleaseFeed::latestPublic);
            if (mock.step != 3) throw new AssertionError("Redirect loop followed");
            System.out.println("PASS public asset redirects, strict package, version, URLs and digest");
        } finally {
            Files.deleteIfExists(downloaded);
            Files.deleteIfExists(apk);
            Files.deleteIfExists(index);
            Files.deleteIfExists(root);
        }
    }
}
