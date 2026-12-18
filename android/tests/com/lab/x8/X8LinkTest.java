package com.lab.x8;

import java.util.Map;

public final class X8LinkTest {
    private static int count;
    private static void check(boolean success) {
        if (!success) throw new AssertionError("Link policy " + count);
        count++;
    }
    public static void main(String[] args) {
        String ip = "192.168.2.10", next = "192.168.2.22";
        String a = X8Identity.digest("AA:01:11:23:45:66"), b = X8Identity.digest("A0:01:11:23:45:22");
        X8Link old = new X8Link(ip, "", false, true);
        check(!old.verified && !old.paired() && old.ip.equals(ip));
        check(!old.check(ip, a, "saved", null, 10).isEmpty());
        check(old.check(ip, a, "manual", null, 10).isEmpty());
        X8Link link = new X8Link(ip, a, true, true);
        check(link.paired() && link.same(next, a));
        check(!link.same(ip, b));
        check(link.check(ip, a, "saved", null, 10).isEmpty());
        check(link.check(next, a, "saved", null, 10).isEmpty());
        check(link.check(next, a, "manual", null, 10).isEmpty());
        check(link.check(ip, b, "manual", null, 10).equals("different"));
        check(link.check(next, b, "saved", null, 10).equals("wrong_device"));
        check(link.check(ip, "", "manual", null, 10).equals("wrong_device"));
        check(link.check(ip, b, "replace", null, 10).equals("changed"));
        X8Link.Review review = new X8Link.Review(next, b, 100);
        check(link.check(next, b, "replace", review, 500).isEmpty());
        check(!link.check(ip, b, "replace", review, 500).isEmpty());
        check(!link.check(next, a, "replace", review, 500).isEmpty());
        check(!link.check(next, b, "replace", review, 60100).isEmpty());
        check(!link.check(next, b, "replace", review, 90).isEmpty());
        check(!link.check("8.8.8.8", a, "manual", null, 1).isEmpty());
        check(!link.check(ip, a, "unknown", null, 1).isEmpty());
        check(!link.check(ip, "invalid", "manual", null, 1).isEmpty());
        check(!new X8Link(ip, a, true, false).check(ip, a, "saved", null, 10).isEmpty());
        check(!new X8Link("invalid", a, true, true).paired());
        check(!new X8Link(ip, "", true, true).check(ip, "", "saved", null, 10).isEmpty());
        check(!link.summary().contains(a) && !link.summary().contains("mac"));
        check(((Map<?,?>) Json.parse(link.summary())).size() == 4);
        System.out.println("PASS " + count + " remembered-X8 and address-change cases");
    }
}
