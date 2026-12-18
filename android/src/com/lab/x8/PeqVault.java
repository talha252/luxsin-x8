package com.lab.x8;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import static java.nio.charset.StandardCharsets.US_ASCII;
import static java.nio.file.StandardCopyOption.ATOMIC_MOVE;
import static java.nio.file.StandardCopyOption.REPLACE_EXISTING;

/** One manual and one pre-edit snapshot for each private X8 address and output. */
final class PeqVault {
    private static final int MAX_BANK = 750000; // X8Protocol's canonical JSON limit
    private static final int MAX_FILES = 32;
    private final Path directory;

    PeqVault(File privateDir) {
        directory = privateDir.toPath().resolve("peq-v1");
    }

    synchronized boolean save(String host, int output, boolean manual, String bankJson) {
        try {
            String key = route(host, output, manual);
            String bank = normalize(bankJson, output);
            // Json.encode emits only ASCII and escapes newlines, including those in labels.
            String body = System.currentTimeMillis() + "\n" + bank;
            replace(directory, key, (digest(key + body) + "\n" + body).getBytes(US_ASCII));
            return true;
        } catch (IOException | RuntimeException e) {
            return false;
        }
    }

    synchronized String load(String host, int output, boolean manual) {
        try {
            String key = route(host, output, manual);
            Path file = directory.resolve(key);
            if (Files.size(file) > MAX_BANK + 96) return "";
            try (BufferedReader in = Files.newBufferedReader(file, US_ASCII)) {
                String checksum = in.readLine();
                long at = Long.parseLong(in.readLine());
                String bank = in.readLine();
                // Bind contents to the complete route, even if two files get swapped.
                if (at <= 0 || bank == null || in.read() != -1
                        || !digest(key + at + "\n" + bank).equals(checksum)
                        || !bank.equals(normalize(bank, output))) return "";
                return "{\"at\":" + at + ",\"bank\":" + bank + "}";
            }
        } catch (IOException | RuntimeException e) {
            return "";
        }
    }

    private static String normalize(String raw, int output) {
        if (raw == null || raw.length() > MAX_BANK) throw new IllegalArgumentException();
        Map<?,?> source = (Map<?,?>) Json.parse(raw);
        if (source == null || (source.containsKey("output") && !Long.valueOf(output).equals(source.get("output"))))
            throw new IllegalArgumentException();
        String clean = X8Protocol.sanitize("peq", source, true);
        Map<?,?> bank = (Map<?,?>) Json.parse(clean);
        List<?> slots = (List<?>) bank.get("peq");
        if (!bank.containsKey("msgCount") || !bank.containsKey("peqEnable")
                || !bank.containsKey("peqSelect") || (Long) bank.get("peqSelect") >= slots.size())
            throw new IllegalArgumentException();

        List<?> originals = (List<?>) source.get("peq");
        for (int i = 0; i < slots.size(); i++) {
            Map<?,?> slot = (Map<?,?>) slots.get(i);
            if (slot.containsKey("invalid") || ((Map<?,?>) originals.get(i)).containsKey("invalid")
                    || !slot.containsKey("canDel")) throw new IllegalArgumentException();
            // Reuse selection's curve checks while retaining the allowlisted metadata.
            Map<Object,Object> curve = new LinkedHashMap<>(slot);
            for (String field : new String[]{"canDel", "brand", "model", "form", "target"})
                curve.remove(field);
            if (!X8Client.validPreset(curve)) throw new IllegalArgumentException();
        }
        return clean;
    }

    // Serialize the count check and replacement across Activity recreations. Reuse
    // one staging file so even interrupted saves cannot accumulate temporary files.
    private static synchronized void replace(Path dir, String key, byte[] bytes) throws IOException {
        Files.createDirectories(dir);
        Path dest = dir.resolve(key), temp = dir.resolve("writing.tmp");
        Files.deleteIfExists(temp);
        String[] existing = dir.toFile().list();
        if (existing == null || (existing.length >= MAX_FILES && !Files.exists(dest)))
            throw new IOException();
        try {
            try (FileOutputStream out = new FileOutputStream(temp.toFile())) {
                out.write(bytes);
                out.getFD().sync();
            }
            Files.move(temp, dest, ATOMIC_MOVE, REPLACE_EXISTING);
        } finally {
            Files.deleteIfExists(temp);
        }
    }

    private static String route(String host, int output, boolean manual) {
        if ((!X8Client.privateIp(host) && !X8Identity.valid(host)) || (output != 0 && output != 2))
            throw new IllegalArgumentException();
        return digest(host + "/" + output + "/" + manual);
    }

    private static String digest(String text) {
        try {
            byte[] bytes = MessageDigest.getInstance("SHA-256").digest(text.getBytes(US_ASCII));
            StringBuilder hex = new StringBuilder(64);
            for (byte b : bytes) {
                hex.append(Character.forDigit((b >>> 4) & 15, 16));
                hex.append(Character.forDigit(b & 15, 16));
            }
            return hex.toString();
        } catch (NoSuchAlgorithmException impossible) {
            throw new AssertionError(impossible);
        }
    }
}
