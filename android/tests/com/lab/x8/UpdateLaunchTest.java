package com.lab.x8;

import static com.lab.x8.UpdateLaunch.Next.*;

/** Lifecycle tests with no Android dependencies. */
public final class UpdateLaunchTest {
    private static void require(boolean ok) {
        if (!ok) throw new AssertionError();
    }

    public static void main(String[] args) {
        UpdateLaunch l = new UpdateLaunch();
        require(l.resume(true, false) == CHECK);
        int cold = l.token();
        require(!l.claim(cold, false));
        require(l.claim(cold, true) && !l.claim(cold, true));
        l.requestPermission(true);
        l.pause();
        l.stopped();
        require(!l.valid(cold) && !l.claim(cold, true));
        require(l.resume(true, true) == INSTALL);
        require(l.resume(true, true) == NONE);
        require(!l.claim(l.token(), true));
        l.returning(); // User dismissed the Android installer.
        l.pause();
        l.stopped();
        require(l.resume(true, true) == NONE && !l.claim(l.token(), true));
        l.pause(); // A short interruption without leaving the app.
        require(l.resume(true, true) == NONE);
        l.pause();
        l.stopped();
        require(l.resume(true, true) == CHECK); // Reopen from Home, same process.
        require(!l.claim(cold, true) && l.claim(l.token(), true));
        l.pause();
        l.stopped();
        l.returning(); // Lab or document picker.
        require(l.resume(true, true) == NONE);
        l.requestPermission(true);
        l.pause();
        l.stopped();
        require(l.resume(true, false) == NONE); // Denied.
        l.requestPermission(false);
        l.pause();
        l.stopped();
        require(l.resume(true, true) == NONE); // Permission-only setup.
        l.pause();
        l.stopped();
        require(l.resume(false, true) == NONE); // Paused automatic updates.
        l.requestPermission(true);
        l.pause();
        require(l.resume(false, true) == INSTALL); // Explicit, manual request.
        System.out.println("PASS cold/warm checks, one prompt, stale callbacks, settings, retry and pause");
    }
}
