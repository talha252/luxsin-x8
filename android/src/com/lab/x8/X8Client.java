package com.lab.x8;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.zip.GZIPInputStream;

/** One read of a preselected private IPv4 address. Never accepts a URL from JavaScript. */
final class X8Client {
    private static final String CUSTOM = "KLMPQRSTUVWXYZABCGHdefIJjkNOlmnopqrstuvwxyzabcghiDEF34501289+67/";
    private static final String NORMAL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    final String host;
    private final String kind;
    private volatile boolean cancelled;
    private volatile HttpURLConnection connection;

    X8Client(String host, String kind) { this.host = host; this.kind = kind; }

    static final class Result {
        final boolean ok;
        final String json;
        Result(boolean ok, String json) { this.ok = ok; this.json = json; }
        static Result failure(String code) { return new Result(false, "\"" + code + "\""); }
    }

    static boolean privateIp(String host) {
        if (host == null || host.length() < 7 || host.length() > 15) return false;
        String[] octets = host.split("\\.", -1);
        if (octets.length != 4) return false;
        int[] n = new int[4];
        for (int i = 0; i < 4; ++i) {
            String s = octets[i];
            if (s.isEmpty() || s.length() > 3 || (s.length() > 1 && s.charAt(0) == '0')) return false;
            for (int k = 0; k < s.length(); ++k) {
                int d = s.charAt(k) - '0';
                if (d < 0 || d > 9) return false;
                n[i] = n[i] * 10 + d;
            }
            if (n[i] > 255) return false;
        }
        if (n[3] == 0 || n[3] == 255) return false;
        return n[0] == 10 || (n[0] == 192 && n[1] == 168)
                || (n[0] == 172 && n[1] >= 16 && n[1] <= 31);
    }

    static String endpoint(String kind) {
        if ("counter".equals(kind)) return "/msgCount";
        if ("state".equals(kind)) return "/dev/info.cgi?action=syncData";
        if ("peq".equals(kind)) return "/dev/info.cgi?action=syncPeq";
        return null;
    }

    void cancel() { cancelled = true; }
    void disconnect() {
        HttpURLConnection c = connection;
        if (c != null) c.disconnect();
    }

    Result read() {
        if (cancelled) return Result.failure("paused");
        if (!privateIp(host)) return Result.failure("invalid_host");
        String path = endpoint(kind);
        if (path == null) return Result.failure("unsupported");
        try {
            URL url = new URL("http", host, 80, path);
            return receive((HttpURLConnection) url.openConnection(Proxy.NO_PROXY));
        } catch (SecurityException e) {
            return Result.failure("denied");
        } catch (IOException | RuntimeException e) {
            return Result.failure("offline");
        }
    }

    // The fixture suite supplies a non-network HttpURLConnection. Production calls read() only.
    Result receive(HttpURLConnection c) {
        int cap = "counter".equals(kind) ? 256 : "peq".equals(kind) ? 2097152 : 262144;
        connection = c;
        try {
            if (cancelled) return Result.failure("paused");
            c.setUseCaches(false);
            c.setInstanceFollowRedirects(false);
            c.setRequestMethod("GET");
            c.setConnectTimeout(2000);
            c.setReadTimeout(3200);
            c.setRequestProperty("Accept-Encoding", "gzip");
            c.setRequestProperty("Cache-Control", "no-store");
            c.setRequestProperty("Connection", "close");
            if (c.getResponseCode() != HttpURLConnection.HTTP_OK) return Result.failure("http");
            if (c.getContentLengthLong() > cap) return Result.failure("too_large");
            byte[] bytes;
            try (InputStream stream = c.getInputStream()) {
                bytes = bounded(stream, cap);
            }
            if (cancelled) return Result.failure("paused");
            return new Result(true, decode(bytes, cap));
        } catch (TooLarge e) {
            return Result.failure("too_large");
        } catch (X8Protocol.WrongDevice e) {
            return Result.failure("wrong_device");
        } catch (SecurityException e) {
            return Result.failure("denied");
        } catch (SocketTimeoutException e) {
            return Result.failure("timeout");
        } catch (IllegalArgumentException e) {
            return Result.failure("invalid_data");
        } catch (IOException | RuntimeException e) {
            return Result.failure("offline");
        } finally {
            connection = null;
            c.disconnect();
        }
    }

    private static final class TooLarge extends IOException {
        private static final long serialVersionUID = 1L;
    }

    private byte[] bounded(InputStream in, int cap) throws IOException {
        byte[] buf = new byte[Math.min(8192, cap)];
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        int n;
        while ((n = in.read(buf)) != -1) {
            if (cancelled || Thread.currentThread().isInterrupted()) throw new IOException();
            if (n > cap - out.size()) throw new TooLarge();
            out.write(buf, 0, n);
        }
        return out.toByteArray();
    }

    private static String strictText(byte[] bytes) {
        try {
            return StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(bytes)).toString();
        } catch (CharacterCodingException e) { throw new IllegalArgumentException(); }
    }

    private String decode(byte[] bytes, int cap) throws TooLarge {
        // Detect gzip by magic so transport-level decompression cannot produce a double decode.
        if (bytes.length >= 2 && bytes[0] == (byte)0x1f && bytes[1] == (byte)0x8b) {
            try (GZIPInputStream zip = new GZIPInputStream(new ByteArrayInputStream(bytes))) {
                bytes = bounded(zip, cap);
            } catch (TooLarge e) {
                throw e;
            } catch (IOException e) {
                throw new IllegalArgumentException();
            }
        }
        String text = strictText(bytes);
        if ("counter".equals(kind)) return X8Protocol.counter(text);
        if (!text.trim().startsWith("{")) {
            StringBuilder encoded = new StringBuilder(text.length());
            for (int i = 0; i < text.length(); ++i) {
                char ch = text.charAt(i);
                if (ch == ' ' || ch == '\n' || ch == '\r' || ch == '\t') continue;
                if (ch == '=') encoded.append(ch);
                else {
                    int pos = CUSTOM.indexOf(ch);
                    if (pos < 0) throw new IllegalArgumentException();
                    encoded.append(NORMAL.charAt(pos));
                }
            }
            byte[] decoded = Base64.getDecoder().decode(encoded.toString());
            String check = Base64.getEncoder().encodeToString(decoded);
            if (!check.contentEquals(encoded) && !Base64.getEncoder().withoutPadding()
                    .encodeToString(decoded).contentEquals(encoded)) throw new IllegalArgumentException();
            text = strictText(decoded);
        }
        return X8Protocol.sanitize(kind, text);
    }
}
