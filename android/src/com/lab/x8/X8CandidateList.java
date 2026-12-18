package com.lab.x8;

import java.util.LinkedHashMap;
import java.util.Map;

/** Per-search results. Only an admitted hint followed by a successful state read is visible. */
final class X8CandidateList {
    private static final int LIMIT = 6;
    private enum Status { PENDING, REJECTED, OTHER, SAVED }
    private final Map<String,Status> hints = new LinkedHashMap<>();
    private final String pinned;

    X8CandidateList(String pinned) {
        this.pinned = X8Identity.valid(pinned) ? pinned : "";
    }

    boolean admit(String ip) {
        if (hints.size() >= LIMIT || !X8Client.privateIp(ip) || hints.containsKey(ip)) return false;
        hints.put(ip, Status.PENDING);
        return true;
    }

    void checked(String ip, boolean validState, String identity) {
        if (hints.get(ip) != Status.PENDING) return;
        boolean same = !pinned.isEmpty() && pinned.equals(identity);
        hints.put(ip, !validState ? Status.REJECTED : same ? Status.SAVED : Status.OTHER);
    }

    String json() {
        StringBuilder out = new StringBuilder("[");
        // Keep the saved device first, then preserve advertisement order even
        // when a slower device finished its state read later.
        for (Status status : new Status[]{Status.SAVED, Status.OTHER}) {
            for (Map.Entry<String,Status> row : hints.entrySet()) {
                if (row.getValue() != status) continue;
                if (out.length() > 1) out.append(',');
                out.append("{\"ip\":").append(Json.encode(row.getKey()))
                        .append(",\"same\":").append(status == Status.SAVED).append('}');
            }
        }
        return out.append(']').toString();
    }
}
