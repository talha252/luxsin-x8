package com.lab.x8;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import static java.nio.charset.StandardCharsets.US_ASCII;

/** Simulated syncPeq snapshots only. No Android, storage permission or X8 required. */
public final class PeqVaultTest {
    private static final String HOST = "192.168.4.23";
    private static final String FLAGS = "\"msgCount\":17,\"peqSelect\":0,\"peqEnable\":1,";
    private static final String FILTERS = "[{\"type\":4,\"fc\":96,\"gain\":-3,\"q\":0.8,"
            + "\"extra\":\"discard\"},{\"type\":10}]";
    private static final String FIRST = "{\"name\":\"Müzik & <1>\",\"autoPre\":true,\"canDel\":0,"
            + "\"brand\":\"Studio\",\"model\":\"A\",\"target\":\"B\",\"form\":\"C\","
            + "\"other\":\"discard\",\"preamp\":-2.5,\"filters\":" + Json.encode(FILTERS) + "}";
    private static final String LAST = "{\"name\":\"Second\",\"autoPre\":0,\"canDel\":1,"
            + "\"preamp\":0,\"filters\":[]}";
    private static final String BANK = "{\"device\":\"Luxsin-X8\",\"address\":\"discard\","
            + FLAGS + "\"peq\":[" + FIRST + "," + LAST + "]}";
    private static int checks;

    private static void check(boolean ok) {
        if (!ok) throw new AssertionError("PEQ vault check " + (checks + 1));
        ++checks;
    }

    private static void run(File root) throws IOException {
        PeqVault vault = new PeqVault(root);
        check(vault.load(HOST, 0, true).isEmpty());
        check(vault.save(HOST, 0, true, BANK));
        String original = new PeqVault(root).load(HOST, 0, true);
        Map<?,?> snapshot = (Map<?,?>) Json.parse(original);
        check(snapshot.size() == 2 && (Long) snapshot.get("at") > 0);
        check(Json.encode(snapshot.get("bank")).equals(X8Protocol.sanitize("peq", BANK)));
        check(!original.contains("discard") && !original.contains(HOST));
        List<?> slots = (List<?>) ((Map<?,?>) snapshot.get("bank")).get("peq");
        Map<?,?> first = (Map<?,?>) slots.get(0);
        check(slots.size() == 2 && "Müzik & <1>".equals(first.get("name")));
        check("Studio".equals(first.get("brand")) && Long.valueOf(1).equals(first.get("autoPre")));
        check(first.get("filters") instanceof List && ((List<?>) first.get("filters")).size() == 2);

        File dir = new File(root, "peq-v1");
        File saved = dir.listFiles()[0];
        String disk = new String(Files.readAllBytes(saved.toPath()), US_ASCII);
        check(!saved.getName().contains(HOST) && !disk.contains(HOST) && !disk.contains("discard"));
        for (String host : new String[]{null, "127.0.0.1", "8.8.8.8", "../file", HOST + ":80"}) {
            check(!vault.save(host, 0, true, BANK));
            check(vault.load(host, 0, true).isEmpty());
        }
        for (int output : new int[]{-1, 1, 3}) {
            check(!vault.save(HOST, output, true, BANK));
            check(vault.load(HOST, output, true).isEmpty());
        }
        for (String bad : new String[]{null, "", "{}", "[]", BANK + "x", new String(new char[750001]),
                BANK.replace("X8", "X9"), BANK.replace(FLAGS, FLAGS + "\"output\":2,"),
                BANK.replace("\"msgCount\":17,", ""), BANK.replace("Count\":17", "Count\":4294967296"),
                BANK.replace("\"peqSelect\":0,", ""), BANK.replace("Select\":0", "Select\":2"),
                BANK.replace("\"peqEnable\":1,", ""), BANK.replace("Enable\":1", "Enable\":-1"),
                BANK.replace(FIRST + "," + LAST, ""), BANK.replace(FIRST, "null"),
                BANK.replace(LAST, "{}"), BANK.replace(LAST, LAST.replace("{", "{\"invalid\":1,")),
                BANK.replace("\"canDel\":1,", ""), BANK.replace("canDel\":1", "canDel\":3"),
                BANK.replace("\"preamp\":0,", ""), BANK.replace("\"autoPre\":0,", ""),
                BANK.replace("\"filters\":[]", "\"filters\":null"),
                BANK.replace(Json.encode(FILTERS), FILTERS.replace("\"type\":4", "\"type\":11")),
                BANK.replace(Json.encode(FILTERS), FILTERS.replace("\"q\":0.8", "\"q\":0"))}) {
            check(!vault.save(HOST, 0, true, bad));
            check(original.equals(vault.load(HOST, 0, true)));
        }

        check(vault.load(HOST, 2, true).isEmpty() && vault.load(HOST, 0, false).isEmpty());
        check(vault.load("10.0.0.7", 0, true).isEmpty());
        String preEdit = BANK.replace("Second", "Pre-edit");
        check(vault.save(HOST, 0, false, preEdit));
        File automatic = dir.listFiles(f -> !f.equals(saved))[0];
        check(vault.save(HOST, 2, true, BANK.replace("Second", "Headphones")));
        check(vault.save("10.0.0.7", 0, true, BANK.replace("Second", "Other X8")));
        check(vault.save(HOST, 0, false, BANK.replace("Second", "Later")));
        check(vault.load(HOST, 0, false).contains("Later"));
        check(vault.load(HOST, 2, true).contains("Headphones"));
        check(vault.load("10.0.0.7", 0, true).contains("Other X8"));
        check(original.equals(vault.load(HOST, 0, true)));
        // Simulate a staging failure while a good snapshot exists.
        Path staging = Files.createDirectory(dir.toPath().resolve("writing.tmp"));
        Files.createFile(staging.resolve("blocked"));
        check(!vault.save(HOST, 0, true, preEdit));
        check(original.equals(vault.load(HOST, 0, true)));
        remove(staging.toFile());
        // A misplaced, damaged or oversized file cannot be presented as a usable backup.
        Files.write(automatic.toPath(), disk.getBytes(US_ASCII));
        check(vault.load(HOST, 0, false).isEmpty());
        Files.write(saved.toPath(), disk.replace("Second", "Third").getBytes(US_ASCII));
        check(vault.load(HOST, 0, true).isEmpty());
        Files.write(saved.toPath(), new byte[750100]);
        check(vault.load(HOST, 0, true).isEmpty());
        Files.write(staging, new byte[1]);
        check(vault.save(HOST, 0, true, BANK) && dir.list().length == 4);
        check(vault.save(HOST, 0, false, preEdit));
        for (int i = 1; i <= 28; i++) check(vault.save("10.2.3." + i, 2, true, BANK));
        check(!vault.save("10.2.3.29", 2, true, BANK) && dir.list().length == 32);
        check(vault.save(HOST, 0, true, BANK.replace("17,", "4294967295,")));
        check(vault.load(HOST, 0, true).contains("4294967295"));
        check(vault.load(HOST, 0, false).contains("Pre-edit"));
        check(!new PeqVault(saved).save(HOST, 0, true, BANK));
    }

    private static void remove(File file) throws IOException {
        if (file.isDirectory()) for (File child : file.listFiles()) remove(child);
        Files.delete(file.toPath());
    }

    public static void main(String[] args) throws IOException {
        Path root = Files.createTempDirectory("x8-peq-vault");
        try {
            run(root.toFile());
            System.out.println("PEQ vault: " + checks + " checks passed");
        } finally {
            remove(root.toFile());
        }
    }
}
