package com.lab.x8;

import com.lab.x8.X8DiscoveryRules.Route;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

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
    private static Route<String> choose(String preferred, boolean manual, String... all) {
        return X8DiscoveryRules.route(preferred, n -> {
            switch (n) {
                case "wifi": case "wifi2": case "eth": return X8DiscoveryRules.LOCAL;
                case "cell": return X8DiscoveryRules.MOBILE;
                case "vpn": case "vpn2": return X8DiscoveryRules.VPN;
                case "other": return X8DiscoveryRules.OTHER;
                default: return X8DiscoveryRules.UNKNOWN;
            }
        }, () -> Arrays.asList(all), manual);
    }

    private static void route() {
        Route<String> wifi = choose("wifi", false, "cell", "eth", "wifi");
        check("wifi".equals(wifi.network) && !wifi.vpn);
        check(wifi.same(choose("cell", false, "cell", "wifi")));
        check("eth".equals(choose(null, false, "cell", "eth").network));
        for (boolean manual : new boolean[]{false, true}) {
            check(choose(null, manual) == null);
            check(choose("cell", manual, "cell") == null);
            check(choose("unknown", manual, "wifi") == null);
            check(choose("other", manual, "wifi") == null);
            check(choose(null, manual, "wifi", "vpn") == null);
            check(choose(null, manual, "wifi", "unknown") == null);
            check(choose("cell", manual, "vpn", "wifi") == null);
            check(choose("cell", manual, "eth", "wifi") == null);
        }
        check(choose("vpn", false, "vpn", "wifi") == null);
        Route<String> vpn = choose("vpn", true, "vpn", "wifi");
        check("vpn".equals(vpn.network) && vpn.vpn);
        check(vpn.canFollow(choose("vpn", true), false));
        check(!vpn.canFollow(choose("vpn2", true), true));
        check(!vpn.canFollow(wifi, true) && !wifi.canFollow(vpn, true));
        // A changed local handle cannot complete an existing job or accept
        // a new command. A later pinned status read can re-establish the link.
        Route<String> returned = choose("wifi2", false);
        check(!wifi.same(null) && !wifi.same(returned));
        check(!returned.canFollow(wifi, false));
        check(returned.canFollow(wifi, true));
        check(!returned.canFollow(null, true));
        check(returned.canFollow(choose("cell", false, "wifi2"), false));
    }

    public static void main(String[] args) throws Exception {
        route();
        subnet();
        discovery();
        mdns();
        System.out.println("PASS " + checks + " local discovery rules. No requests.");
    }
}
