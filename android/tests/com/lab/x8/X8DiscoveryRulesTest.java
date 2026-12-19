package com.lab.x8;

import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/** Synthetic packets and literal addresses only. No DNS, traffic or Android services. */
public final class X8DiscoveryRulesTest {
    private static int checks;
    private static void check(boolean pass) {
        if (!pass) throw new AssertionError("Discovery rule " + (checks + 1));
        checks++;
    }

    private static InetAddress ip(int a, int b, int c, int d) throws Exception {
        return InetAddress.getByAddress(new byte[]{(byte)a, (byte)b, (byte)c, (byte)d});
    }

    private static boolean ssdp(String s) {
        byte[] bytes = s.getBytes(StandardCharsets.US_ASCII);
        return X8DiscoveryRules.ssdp(bytes, bytes.length);
    }

    private static void subnet() throws Exception {
        X8DiscoveryRules lan = new X8DiscoveryRules(ip(192,168,20,130), 26);
        check(lan.offer(ip(192,168,20,130)) == null);
        check(lan.offer(ip(192,168,20,128)) == null);
        check(lan.offer(ip(192,168,20,191)) == null);
        check(lan.offer(ip(192,168,20,192)) == null);
        check(lan.offer(ip(192,168,20,127)) == null);
        check(lan.offer(ip(192,168,21,129)) == null);
        check(lan.offer(ip(10,0,0,50)) == null);
        check(lan.offer(ip(203,0,113,10)) == null);
        check(lan.offer(null) == null);
        check(lan.offer(InetAddress.getByAddress(new byte[16])) == null);
        check("192.168.20.129".equals(lan.offer(ip(192,168,20,129))));
        check(lan.offer(ip(192,168,20,129)) == null);
        for (int i = 1; i < 6; i++) check(lan.offer(ip(192,168,20,130+i)) != null);
        check(lan.offer(ip(192,168,20,190)) == null);
        check(new X8DiscoveryRules(ip(172,31,9,2), 23).offer(ip(172,31,8,12)) != null);
        check(new X8DiscoveryRules(ip(10,0,0,1), 8).offer(ip(10,1,2,3)) != null);
        for (int n : new int[]{-1,0,31,32,33}) {
            try { new X8DiscoveryRules(ip(192,168,1,1), n); throw new AssertionError(); }
            catch (IllegalArgumentException expected) { checks++; }
        }
        try { new X8DiscoveryRules(ip(203,0,113,1), 24); throw new AssertionError(); }
        catch (IllegalArgumentException expected) { checks++; }
    }

    private static void discovery() {
        for (String n : new String[]{"Luxsin-X8", "luxsin x8 (2)", "LUXSIN_X8-123", "LuxsinX8", "Living room · Luxsin.X8"})
            check(X8DiscoveryRules.named(n));
        for (String n : new String[]{null, "Luxsin-X80", "X8", "Luxsin", "NotLuxsin-X8", "Luxsin-X9", "Luxsin-X8plus"})
            check(!X8DiscoveryRules.named(n));
        String response = "HTTP/1.1 200 OK\r\nST: upnp:rootdevice\r\n"
                + "Server: Vendor/1.0 UPnP/1.1 Luxsin-X8/2.0\r\n"
                + "LOCATION: http://203.0.113.5/irrel.xml\r\n\r\n";
        check(ssdp(response));
        check(ssdp(response.replace("Server:", "uSn:")));
        check(!ssdp(response.replace("Server:", "LOCATION:")));
        check(!ssdp(response.replace("Luxsin-X8", "Other")));
        check(!ssdp(response.replace("200 OK", "301 Moved")));
        check(!ssdp(response.replace("upnp:rootdevice", "ssdp:all")));
        check(!ssdp(response.replace("\r\n\r\n", "\r\n")));
        check(!ssdp(response.replace("Server:", "\r\nServer:")));
        check(!ssdp(response + new String(new char[2049])));
    }

    private static void mdns() throws Exception {
        InetAddress sender = ip(192,168,6,11);
        byte[] question = X8DiscoveryRules.question(0xeafe);
        check(question.length == 33 && question[0] == (byte)0xea && question[1] == (byte)0xfe);
        check("Luxsin-X8".equals(new String(question, 13, 9, StandardCharsets.US_ASCII)));
        check(question[5] == 1 && question[22] == 5 && question[30] == 1 && question[32] == 1);
        byte[] answer = Arrays.copyOf(question, 49);
        answer[2] = (byte)0x84;
        answer[7] = 1;
        byte[] record = {(byte)0xc0,12,0,1,0,1,0,0,0,10,0,4,(byte)192,(byte)168,6,11};
        System.arraycopy(record, 0, answer, 33, record.length);
        check(X8DiscoveryRules.mdns(answer, answer.length, 0xeafe, sender));
        check(!X8DiscoveryRules.mdns(answer, answer.length, 1, sender));
        check(!X8DiscoveryRules.mdns(answer, answer.length, 0xeafe, ip(192,168,6,12)));
        for (int length = 0; length < answer.length; length++)
            check(!X8DiscoveryRules.mdns(answer, length, 0xeafe, sender));
        for (int index : new int[]{5,7,21,30,32,34,36,38,42,44,48}) {
            byte[] changed = answer.clone();
            changed[index] = 0;
            check(!X8DiscoveryRules.mdns(changed, changed.length, 0xeafe, sender));
        }
        byte[] longName = Arrays.copyOf(answer, 64);
        System.arraycopy(question, 12, longName, 33, 17);
        System.arraycopy(record, 2, longName, 50, 14);
        longName[13] = 'l';
        check(X8DiscoveryRules.mdns(longName, longName.length, 0xeafe, sender));
        longName[34] = 'Z';
        check(!X8DiscoveryRules.mdns(longName, longName.length, 0xeafe, sender));
    }

    // Network names stand in for Android Network objects.
    private static void route() {
        Map<String,Integer> kinds = new HashMap<>();
        kinds.put("wifi", X8DiscoveryRules.LOCAL);
        kinds.put("eth", X8DiscoveryRules.LOCAL);
        kinds.put("cell", X8DiscoveryRules.OTHER);
        kinds.put("vpn", X8DiscoveryRules.VPN);
        java.util.function.ToIntFunction<String> kind = n -> kinds.getOrDefault(n, X8DiscoveryRules.OTHER);
        // Wi-Fi is the default.
        check("wifi".equals(X8DiscoveryRules.route("wifi", kind, Arrays.asList("cell", "wifi"))));
        // Wi-Fi+ moved the default to mobile data while Wi-Fi stays connected.
        check("wifi".equals(X8DiscoveryRules.route("cell", kind, Arrays.asList("cell", "wifi"))));
        check("eth".equals(X8DiscoveryRules.route(null, kind, Arrays.asList(null, "cell", "eth", "wifi"))));
        // Mobile data only, or nothing at all.
        check(X8DiscoveryRules.route("cell", kind, Arrays.asList("cell")) == null);
        check(X8DiscoveryRules.route(null, kind, Collections.<String>emptyList()) == null);
        // A VPN default is never bypassed, even with Wi-Fi underneath.
        check(X8DiscoveryRules.route("vpn", kind, Arrays.asList("vpn", "wifi")) == null);
        // A VPN that is not the default is never chosen.
        check("wifi".equals(X8DiscoveryRules.route("cell", kind, Arrays.asList("vpn", "wifi"))));
    }

    public static void main(String[] args) throws Exception {
        route();
        subnet();
        discovery();
        mdns();
        System.out.println("PASS " + checks + " local discovery rules. No requests.");
    }
}
