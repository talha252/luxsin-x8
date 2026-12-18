package com.lab.x8;

/** Compare a verified X8 response with the saved device. No identifiers in UI responses. */
final class X8Link {
    final String ip, identity;
    final boolean verified, auto;

    X8Link(String ip, String pin, boolean verified, boolean auto) {
        this.ip = X8Client.privateIp(ip) ? ip : "";
        this.verified = !this.ip.isEmpty() && verified;
        this.identity = this.verified && X8Identity.valid(pin) ? pin : "";
        this.auto = auto;
    }

    boolean paired() { return !identity.isEmpty(); }

    String summary() {
        return "{\"ip\":" + Json.encode(ip) + ",\"paired\":" + paired()
                + ",\"verified\":" + verified + ",\"auto\":" + auto + "}";
    }

    static final class Review {
        final String host, identity;
        final long when;
        Review(String host, String identity, long when) {
            this.host = host;
            this.identity = identity;
            this.when = when;
        }

        boolean matches(String address, String digest, long now) {
            return now >= when && now - when < 60000 && host.equals(address) && identity.equals(digest);
        }
    }

    // A legacy address only prefills the field. A phone without a device
    // identity may reconnect manually but cannot follow an address change.
    boolean same(String host, String pin) {
        return paired() ? identity.equals(pin) : host.equals(ip);
    }

    String check(String host, String pin, String mode, Review review, long now) {
        if (!X8Client.privateIp(host) || pin == null || (!pin.isEmpty() && !X8Identity.valid(pin)))
            return "invalid_data";
        if ("saved".equals(mode)) return paired() && auto && identity.equals(pin) ? "" : "wrong_device";
        if ("replace".equals(mode))
            return review != null && review.matches(host, pin, now) ? "" : "changed";
        if (!"manual".equals(mode)) return "invalid_data";
        if (paired() && pin.isEmpty()) return "wrong_device";
        return verified && !same(host, pin) ? "different" : "";
    }
}
