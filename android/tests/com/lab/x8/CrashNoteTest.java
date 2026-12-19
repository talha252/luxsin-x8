package com.lab.x8;

/** The crash note keeps types and app code locations, never messages. */
public final class CrashNoteTest {
    private static int checks;
    private static void check(boolean pass) {
        if (!pass) throw new AssertionError("Crash note " + (checks + 1));
        checks++;
    }

    private static Throwable nested() {
        try {
            throw new IllegalStateException("host 192.168.1.42 preset Bedroom");
        } catch (IllegalStateException inner) {
            return new RuntimeException("wrapped 10.0.0.7", inner);
        }
    }

    public static void main(String[] args) {
        String note = CrashNote.describe(nested(), "main");
        check(note.startsWith("main java.lang.RuntimeException at "));
        check(note.contains(" caused by java.lang.IllegalStateException at "));
        check(note.contains("CrashNoteTest.nested:"));
        check(!note.contains("192.168") && !note.contains("10.0.0.7") && !note.contains("Bedroom"));
        check(!note.contains("com.lab.x8."));
        check(CrashNote.describe(new Error(), "pool-2-thread-1").startsWith("worker java.lang.Error"));
        // Deep cause chains and stacks stay short.
        Throwable deep = new Exception();
        for (int i = 0; i < 20; i++) deep = new Exception(deep);
        check(CrashNote.describe(deep, null).split(" caused by ").length == 3);
        Throwable wide = new Exception();
        StackTraceElement[] frames = new StackTraceElement[400];
        for (int i = 0; i < frames.length; i++)
            frames[i] = new StackTraceElement("com.lab.x8.Very" + "Long".replace("L", "LLLLLLLLLLLLLLLLLLLL") + i, "m", "F.java", i);
        wide.setStackTrace(frames);
        check(CrashNote.describe(new Exception(new Exception(wide)), "main").length() <= CrashNote.MAX);
        System.out.println("PASS " + checks + " crash note rules. No messages kept.");
    }
}
