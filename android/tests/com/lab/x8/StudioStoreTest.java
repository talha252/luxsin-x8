package com.lab.x8;

public final class StudioStoreTest {
    public static void main(String[] args) {
        String id = X8Identity.digest("00:11:22:33:44:55");
        X8Link x = new X8Link("192.168.1.10", id, true, true);
        X8Link moved = new X8Link("192.168.1.45", id, true, true);
        X8Link other = new X8Link(x.ip, X8Identity.digest("00:11:22:33:44:77"), true, true);
        X8Link unverified = new X8Link(x.ip, id, false, true);
        String base = "history-0/[Flat,0]";
        String key = StudioStore.key(base, x);
        assert key != null && !key.contains(id) && !key.contains(x.ip);
        assert key.equals(StudioStore.key(base, moved));
        assert !key.equals(StudioStore.key(base, other));
        assert !key.equals(StudioStore.key("history-2/[Flat,0]", x));
        assert !key.equals(StudioStore.key("history-0/[Flat,1]", x));
        assert StudioStore.key(base, unverified) == null;
        String demo = "history-demo-0/[Flat,0]";
        assert StudioStore.key(demo, unverified).equals(StudioStore.key(demo, x));
        assert !key.equals(StudioStore.key(demo, x));
        assert "blind-t5".equals(StudioStore.key("blind-t5", x));
        assert "blind-lyd5".equals(StudioStore.key("blind-lyd5", other));
        for (String bad : new String[]{null, "ip", "history", "history-0/", "history-4/[Flat]",
                "blind-unknown", "history-1/" + new String(new char[32768])}) {
            assert StudioStore.key(bad, x) == null;
        }
        assert StudioStore.fits("") && StudioStore.fits(new String(new char[102400]));
        assert !StudioStore.fits(null) && !StudioStore.fits(new String(new char[102401]));
        System.out.println("PASS Studio storage keys, device and preset separation, bounds");
    }
}
