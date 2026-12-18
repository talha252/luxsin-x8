# X8 Monitor · private app updates

The first version with the updater is **0.10.0**. Install this one APK manually over 0.9.0. Both use the same package and signing certificate. Keep your app data in place. The Android updater has no X8 address, audio commands, firmware images or flash access.

## One-time connection on the phone

1. Open **App updates** on the start screen or **… → App updates** while monitoring. Tap **Create token on GitHub**. This launches the external browser.
2. Use the **talha252** account and choose **Only select repositories → luxsin-x8**. Set repository **Contents** to **Read-only**. Leave other optional permissions off and choose an expiry date. Check these settings in GitHub. X8 Monitor can verify access to the feed but cannot check every permission attached to the token.
3. Return to X8 Monitor. Tap **Connect on this phone**, paste the fine-grained token into the native Android dialog and tap **Connect**. Keep the token private. Never put it into the AI EQ box, an issue or a chat. This first check uses the current network.
4. A successful read enables automatic checks and downloads. Look for **Automatic** and the last check time. Use **Check now** for immediate checks on the current network. **Off** keeps manual checks available.
5. When a newer APK is available, the app displays a banner. Review the notes. If necessary use **Open Android settings**, allow this app to install updates, then return and choose **Install update**. Android will request confirmation. Declining leaves the installed version in place.

**Replace token** is for expiry or revocation. **Disconnect** removes the encrypted token, key and pending update from the phone and cancels scheduled checks. To invalidate a token at GitHub, delete it in [fine-grained token settings](https://github.com/settings/personal-access-tokens). This process leaves your X8 connection and saved EQ recipes alone.

## Delivery and trust

- The updater reads [stable.json](../../distribution/android/stable.json) and derives the versioned filename from a strict three-part numeric version. The only origin is the GitHub HTTPS [Contents API](https://docs.github.com/en/rest/repos/contents#get-repository-content) for this private repository on main. No remote URL, file path or installer choice is accepted. The Android client rejects redirects. Requests are read-only. GitHub sees the account and normal request metadata, including the phone's public network address. No X8 address, preset, diagnostic, AI prompt or audio metadata enters this client.
- Before setup the app makes no GitHub requests. The password field lives in an Android dialog with screen capture and autofill disabled. Only encrypted credential data and a fresh IV are persisted using AES-GCM with an [Android Keystore](https://developer.android.com/privacy-and-security/keystore) key. No token reaches the WebView. The UI has no programmatic clipboard read. Clear the clipboard after setup.
- The [JobScheduler](https://developer.android.com/reference/android/app/job/JobInfo.Builder#setPeriodic(long)) job requests a daily window on an unmetered network. The OS can defer checks. The app checks for overdue work on resume. It announces an available update inside the app. There is no background installation or push notification.
- The client bounds the index to 16 KiB and the APK to 16 MiB. The SHA-256 digest and size from the repository detect transfer problems. The APK signing certificate establishes the independent trust check. The package must be com.lab.x8, use the same current signing certificate, match both declared version values, support the phone and advance the installed version code. Treat release notes as informational text.
- A temporary candidate becomes ready through atomic rename. A tap on **Install update** repeats verification, checks Android's [package installation permission](https://developer.android.com/reference/android/content/pm/PackageManager#canRequestPackageInstalls()) and grants a read-only content URI for those exact bytes to a system installer. A private provider rechecks the digest before returning the descriptor. No arbitrary files can be shared.
- ACCESS_NETWORK_STATE checks the connection. RECEIVE_BOOT_COMPLETED allows Android to retain scheduled work across restarts. REQUEST_INSTALL_PACKAGES supports the explicit installer action. INTERNET also supports the pre-existing local X8 monitor. No external storage permission is used.

## Release procedure

Keep the original signing key outside Git. Run the builder using that identity. Run the [release helper](../prepare_update.py) with the APK path and a short ASCII line of notes via `--notes`. It checks the Android signature and pinned distribution certificate, version, package and asset bytes, then prepares the feed. Commit the versioned APK and stable.json together under distribution/android in the private repository. Retain prior immutable APK names. Publish a higher version code to correct a release. A new signing key will require a separate migration.

The [offline feed tests](../tests/com/lab/x8/ReleaseFeedTest.java) intercept every request. The [browser tests](../../tests/ui_soundware.py) supply synthetic native status, including failed checks and a simulated newer build. The [APK report](../../reports/apk.txt) records the signer and package. Real token access, Android Keystore, scheduling after reboot, installer approval and settings retention across an actual update require a phone test. On the first connection expect 0.10.0 to be current until a later signed release is published.
