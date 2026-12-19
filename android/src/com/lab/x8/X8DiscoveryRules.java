package com.lab.x8;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.function.Supplier;
import java.util.function.ToIntFunction;
import java.util.regex.Pattern;

/** Discovery yields hints, never a trusted identity. Only syncData can confirm a device. */
final class X8DiscoveryRules {
    static final int MAX_HINTS = 6;
    static final int MAX_PACKET = 2048;
    static final int UNKNOWN = 0, LOCAL = 1, VPN = 2, MOBILE = 3, OTHER = 4;
    private static final Pattern MODEL = Pattern.compile(
            "(?i)(?:^|[^a-z0-9])luxsin[ ._-]*x[ ._-]*8(?:$|[^a-z0-9])");
    private static final byte[] NAME = "\011Luxsin-X8\005local\000".getBytes(StandardCharsets.US_ASCII);
    private final int local;
    private final int mask;
    private final Set<String> seen = new HashSet<>();

    X8DiscoveryRules(InetAddress address, int prefix) {
        if (!(address instanceof Inet4Address) || !X8Client.privateIp(address.getHostAddress())
                || prefix < 1 || prefix > 30) throw new IllegalArgumentException();
        local = bits(address);
        mask = -1 << (32 - prefix);
    }

    private static int bits(InetAddress ip) {
        int n = 0;
        for (byte b : ip.getAddress()) n = n << 8 | (b & 255);
        return n;
    }

    // Exclude this phone, addresses off the current link and the subnet/broadcast
    // endpoints even when the network uses a non-/24 prefix.
    String offer(InetAddress ip) {
        if (!(ip instanceof Inet4Address) || seen.size() >= MAX_HINTS) return null;
        int n = bits(ip);
        if (n == local || ((n ^ local) & mask) != 0 || (n & ~mask) == 0 || (n | mask) == -1)
            return null;
        String host = ip.getHostAddress();
        return X8Client.privateIp(host) && seen.add(host) ? host : null;
    }

    static boolean named(String name) {
        return name != null && name.length() <= 256 && MODEL.matcher(name).find();
    }

    // Never dereference LOCATION or accept an IP carried in an SSDP field.
    static boolean ssdp(byte[] packet, int size) {
        if (size < 20 || size > MAX_PACKET || size > packet.length) return false;
        String s = new String(packet, 0, size, StandardCharsets.US_ASCII);
        int end = s.indexOf("\r\n\r\n");
        if (end < 0 || !s.regionMatches(true, 0, "HTTP/1.1 200 OK\r\n", 0, 17)) return false;
        boolean root = false, model = false;
        for (String line : s.substring(0, end).split("\r\n")) {
            int colon = line.indexOf(':');
            if (colon < 1) continue;
            String key = line.substring(0, colon), value = line.substring(colon + 1).trim();
            if ("ST".equalsIgnoreCase(key)) root = "upnp:rootdevice".equalsIgnoreCase(value);
            if ("USN".equalsIgnoreCase(key) || "SERVER".equalsIgnoreCase(key)) model |= named(value);
        }
        return root && model;
    }

    // One fixed, link-local A question from an ephemeral port (legacy-unicast
    // mDNS). No system DNS fallback or hostname supplied by a peer.
    static byte[] question(int id) {
        byte[] q = new byte[12 + NAME.length + 4];
        q[0] = (byte) (id >>> 8);
        q[1] = (byte) id;
        q[5] = 1;
        System.arraycopy(NAME, 0, q, 12, NAME.length);
        q[q.length - 3] = 1;
        q[q.length - 1] = 1;
        return q;
    }

    private static int word(byte[] data, int i) {
        return (data[i] & 255) << 8 | (data[i + 1] & 255);
    }

    private static boolean nameAt(byte[] data, int offset, int length) {
        if (offset + NAME.length > length) return false;
        for (int i = 0; i < NAME.length; i++) {
            int a = data[offset + i] & 255, b = NAME[i];
            if (a != b && !(a >= 'A' && a <= 'Z' && a + 32 == b)
                    && !(b >= 'A' && b <= 'Z' && b + 32 == a)) return false;
        }
        return true;
    }

    // Accept only a direct A for the fixed question whose address is the
    // source of this datagram. No arbitrary compression chains or aliases.
    static boolean mdns(byte[] data, int length, int id, InetAddress sender) {
        int end = 12 + NAME.length;
        if (!(sender instanceof Inet4Address) || length > MAX_PACKET || length > data.length
                || length < end + 4 || word(data, 0) != id || (word(data, 2) & 0xfa0f) != 0x8000
                || word(data, 4) != 1 || !nameAt(data, 12, length)
                || word(data, end) != 1 || word(data, end + 2) != 1) return false;
        int count = word(data, 6), pos = end + 4;
        if (count > 16) return false;
        for (int i = 0; i < count; i++) {
            if (pos + 2 > length) return false;
            if (word(data, pos) == 0xc00c) pos += 2;
            else if (nameAt(data, pos, length)) pos += NAME.length;
            else return false;
            if (pos + 10 > length) return false;
            int size = word(data, pos + 8);
            if (pos + 10 + size > length) return false;
            if (word(data, pos) == 1 && (word(data, pos + 2) & 0x7fff) == 1 && size == 4
                    && (word(data, pos + 4) | word(data, pos + 6)) != 0
                    && (word(data, pos + 10) << 16 | word(data, pos + 12)) == bits(sender)) return true;
            pos += 10 + size;
        }
        return false;
    }

    static final class Route<T> {
        final T network;
        final boolean vpn;

        Route(T network, boolean vpn) {
            this.network = network;
            this.vpn = vpn;
        }

        boolean same(Route<T> other) {
            return other != null && vpn == other.vpn && network.equals(other.network);
        }

        // Only a fresh identity-checked status read can move a paired session
        // to a new local network. A different VPN needs manual confirmation.
        boolean canFollow(Route<T> previous, boolean pinnedStateRead) {
            return same(previous) || (pinnedStateRead && previous != null && !previous.vpn && !vpn);
        }
    }

    // A known default is authoritative. Wi-Fi+ can move the default to mobile
    // while leaving one local network connected. Never guess between local links.
    static <T> Route<T> route(T preferred, ToIntFunction<T> kind, Supplier<List<T>> all, boolean manual) {
        if (preferred != null) {
            int k = kind.applyAsInt(preferred);
            if (k == LOCAL) return new Route<>(preferred, false);
            if (k == VPN && manual) return new Route<>(preferred, true);
            if (k != MOBILE) return null;
        }
        T local = null;
        for (T network : all.get()) {
            if (network == null) return null;
            int k = kind.applyAsInt(network);
            if (k == UNKNOWN || k == VPN) return null;
            if (k != LOCAL) continue;
            if (local != null && !local.equals(network)) return null;
            local = network;
        }
        return local == null ? null : new Route<>(local, false);
    }
}
