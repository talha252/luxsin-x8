package com.lab.x8;

/**
 * A short, private description of the last app failure for the read-only
 * diagnostics report. Exception messages are never kept: they can contain
 * addresses, preset names or device data. Only types and code locations remain.
 */
final class CrashNote {
    static final int MAX = 600;
    private static final int FRAMES = 4;

    private CrashNote() {}

    // Keep the existing report allowlist. A suffix is valid only if it is the
    // exact local note returned by the native bridge, including the timestamp.
    static boolean validReport(String report, String localNote) {
        if (X8Protocol.safeReport(report)) return true;
        if (report == null || localNote == null || localNote.isEmpty() || localNote.length() > MAX
                || localNote.indexOf('\n') >= 0 || localNote.indexOf('\r') >= 0) return false;
        String suffix = "\nLast app problem " + localNote;
        return report.length() <= 260 + suffix.length() && report.endsWith(suffix)
                && X8Protocol.safeReport(report.substring(0, report.length() - suffix.length()));
    }

    static String describe(Throwable failure, String thread) {
        StringBuilder out = new StringBuilder();
        out.append(thread == null || thread.startsWith("main") ? "main" : "worker").append(' ');
        int depth = 0;
        for (Throwable t = failure; t != null && depth < 3; t = t.getCause(), depth++) {
            if (depth > 0) out.append(" caused by ");
            out.append(t.getClass().getName());
            int shown = 0;
            for (StackTraceElement e : t.getStackTrace()) {
                // App frames locate the fault; the first frame shows where it surfaced.
                if (shown > 0 && !e.getClassName().startsWith("com.lab.x8.")) continue;
                out.append(shown == 0 ? " at " : " < ")
                        .append(e.getClassName().replace("com.lab.x8.", ""))
                        .append('.').append(e.getMethodName()).append(':').append(e.getLineNumber());
                if (++shown == FRAMES) break;
            }
        }
        return out.length() > MAX ? out.substring(0, MAX) : out.toString();
    }
}
