package com.lab.x8;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import android.util.JsonReader;
import android.util.JsonToken;
import android.webkit.JavascriptInterface;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.StringReader;
import java.nio.ByteBuffer;
import java.nio.CharBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** One private JSON snapshot and single-use, user-selected Android documents. */
public final class LibraryBridge {
    private static final int PICKER = 0x5808;
    private static final int JSON_LIMIT = 1024 * 1024, ROOM_LIMIT = 2 * JSON_LIMIT;
    private static final Object STORE = new Object();
    private static volatile boolean turkish;
    static boolean turkish() { return turkish; }
    private final MainActivity owner;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final File state;
    private volatile boolean closed, resumed;
    private Request current; // Main thread only, including delivery after resume.

    private static final class Request {
        final String kind;
        final byte[] output;
        String filename;
        boolean waiting = true;
        String reply;
        Request(String kind, byte[] output) { this.kind = kind; this.output = output; }
    }

    LibraryBridge(MainActivity owner) {
        this.owner = owner;
        state = new File(owner.getFilesDir(), "sound-library.json");
    }

    // Only the root preference controls native UI. Never inspect nested drafts.
    // Null denotes bad document framing. Further validation belongs to the UI.
    private static String languageOf(String text) {
        if (text == null || text.length() > JSON_LIMIT) return null;
        try (JsonReader json = new JsonReader(new StringReader(text))) {
            json.setLenient(false);
            if (json.peek() != JsonToken.BEGIN_OBJECT) return null;
            json.beginObject();
            String language = "en";
            while (json.hasNext()) {
                boolean preference = "lang".equals(json.nextName());
                if (preference && json.peek() == JsonToken.STRING) {
                    language = "tr".equals(json.nextString()) ? "tr" : "en";
                } else {
                    if (preference) language = "en";
                    json.skipValue();
                }
            }
            json.endObject();
            return json.peek() == JsonToken.END_DOCUMENT ? language : null;
        } catch (IOException | RuntimeException invalid) { return null; }
    }

    private static byte[] encode(String text) {
        try {
            ByteBuffer bytes = StandardCharsets.UTF_8.newEncoder().encode(CharBuffer.wrap(text));
            if (bytes.remaining() > JSON_LIMIT) return null;
            byte[] copy = new byte[bytes.remaining()];
            bytes.get(copy);
            return copy;
        } catch (CharacterCodingException invalid) { return null; }
    }

    // A provider's advertised size is optional and cannot be used as a bound.
    private static String read(InputStream input, int limit) throws IOException {
        if (input == null) throw new IOException();
        byte[] bytes = new byte[limit + 1];
        int length = 0;
        while (length <= limit) {
            if (Thread.currentThread().isInterrupted()) throw new IOException();
            int n = input.read(bytes, length, Math.min(32768, bytes.length - length));
            if (n < 0) break;
            if (n == 0) throw new IOException();
            length += n;
        }
        if (length == 0 || length > limit) throw new IllegalArgumentException();
        String text = StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(bytes, 0, length)).toString();
        if (text.indexOf(0) >= 0) throw new IllegalArgumentException();
        return text;
    }

    // WebView invokes these synchronous methods on its private bridge thread.
    @JavascriptInterface public String load() {
        synchronized (STORE) {
            if (closed) return "";
            try {
                // Only a confirmed absence should let the UI initialize an empty library.
                if (Files.notExists(state.toPath())) {
                    turkish = false;
                    return "";
                }
                try (InputStream in = new FileInputStream(state)) {
                    String text = read(in, JSON_LIMIT);
                    String language = languageOf(text);
                    if (language == null) return "!corrupt";
                    turkish = "tr".equals(language);
                    return text;
                }
            } catch (IOException | RuntimeException invalid) { return "!corrupt"; }
        }
    }

    @JavascriptInterface public boolean save(String text) {
        String language = languageOf(text);
        if (language == null) return false;
        byte[] bytes = encode(text);
        if (bytes == null) return false;
        synchronized (STORE) {
            if (closed || !resumed) return false;
            File temp = new File(state.getParentFile(), state.getName() + ".new");
            try {
                try (FileOutputStream out = new FileOutputStream(temp)) {
                    out.write(bytes);
                    out.getFD().sync();
                }
                Files.move(temp.toPath(), state.toPath(), StandardCopyOption.ATOMIC_MOVE,
                        StandardCopyOption.REPLACE_EXISTING);
                turkish = "tr".equals(language);
                return true;
            } catch (IOException | RuntimeException failed) {
                temp.delete();
                return false;
            }
        }
    }

    @JavascriptInterface public void pick(String kind) {
        if (!"backup".equals(kind) && !"left".equals(kind) && !"right".equals(kind)) return;
        owner.runOnUiThread(() -> begin(new Request(kind, null)));
    }

    @JavascriptInterface public void exportBackup(String json) {
        byte[] bytes = languageOf(json) == null ? null : encode(json);
        owner.runOnUiThread(() -> begin(new Request("export", bytes)));
    }

    // Only the native device client can hand the picker downloaded bytes.
    // The dashboard receives the outcome, never the file data or destination.
    void saveDeviceFile(String filename, byte[] bytes) {
        Request request = new Request("device", bytes);
        request.filename = filename;
        begin(request);
    }

    private void begin(Request request) {
        if (closed || !resumed || owner.isFinishing() || owner.isDestroyed()) return;
        if (current != null) {
            owner.page.evaluateJavascript(callback(request, false, "busy"), null);
            return;
        }
        current = request;
        boolean device = "device".equals(request.kind);
        boolean export = device || "export".equals(request.kind);
        if (export && request.output == null) {
            finish(request, callback(request, false, "invalid"));
            return;
        }
        Intent picker = new Intent(export ? Intent.ACTION_CREATE_DOCUMENT : Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_LOCAL_ONLY, true);
        if (device) {
            picker.setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE, request.filename);
        } else if (export) {
            picker.setType("application/json").putExtra(Intent.EXTRA_TITLE, "X8-Monitor-backup.json");
        } else {
            String[] types = "backup".equals(request.kind)
                    ? new String[]{"application/json", "text/plain", "application/octet-stream"}
                    : new String[]{"text/*", "application/csv", "application/octet-stream"};
            picker.setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES, types);
        }
        try {
            owner.startActivityForResult(picker, PICKER);
        } catch (RuntimeException unavailable) {
            finish(request, callback(request, false, "failed"));
        }
    }

    void result(int code, int result, Intent data) {
        Request request = current;
        if (closed || code != PICKER || request == null || !request.waiting) return;
        request.waiting = false;
        if (result != Activity.RESULT_OK) {
            finish(request, callback(request, false, result == Activity.RESULT_CANCELED ? "cancel" : "failed"));
            return;
        }
        Uri uri = data == null ? null : data.getData();
        if (uri == null || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())
                || uri.getAuthority() == null || uri.getAuthority().isEmpty()
                || uri.getAuthority().endsWith(owner.getPackageName() + ".updates")) {
            finish(request, callback(request, false, "invalid"));
            return;
        }
        io.execute(() -> {
            String reply = transfer(request, uri);
            owner.runOnUiThread(() -> finish(request, reply));
        });
    }

    private String transfer(Request request, Uri uri) {
        try {
            ContentResolver resolver = owner.getContentResolver();
            if (request.output != null) {
                try (OutputStream out = resolver.openOutputStream(uri, "wt")) {
                    if (out == null) throw new IOException();
                    out.write(request.output);
                }
                return callback(request, true, "");
            }
            try (InputStream in = resolver.openInputStream(uri)) {
                String text = read(in, "backup".equals(request.kind) ? JSON_LIMIT : ROOM_LIMIT);
                return callback(request, true, text);
            }
        } catch (CharacterCodingException | IllegalArgumentException invalid) {
            return callback(request, false, "invalid");
        } catch (IOException | RuntimeException failed) {
            return callback(request, false, "failed");
        }
    }

    private static String callback(Request request, boolean ok, String text) {
        if ("device".equals(request.kind))
            return "if(window.x8DownloadResult)window.x8DownloadResult(" + ok + "," + Json.encode(text) + ");";
        return "if(typeof window.x8FileResult==='function')window.x8FileResult("
                + Json.encode(request.kind) + "," + ok + "," + Json.encode(text) + ");";
    }

    private void finish(Request request, String reply) {
        if (closed || request != current) return;
        request.reply = reply;
        deliver();
    }

    private void deliver() {
        if (!resumed || closed || current == null || current.reply == null || owner.page == null) return;
        String script = current.reply;
        current = null;
        owner.page.evaluateJavascript(script, null);
    }

    void resume() { resumed = true; deliver(); }
    void pause() { resumed = false; }
    void close() {
        closed = true;
        current = null;
        io.shutdownNow();
    }
}
