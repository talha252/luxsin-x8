# X8 Monitor app updates

## v0.26.0 and later

**App updates → Check on launch** checks the [latest public GitHub release](https://github.com/talha252/luxsin-x8/releases/latest) when X8 Monitor starts or reopens after stopping. This is on by default for `com.talha252.x8monitor`. You need no GitHub account, access token or X8 connection. The app does not poll for releases on a timer or schedule background checks. **Check now** works even with the switch off.

- **Coming from v0.25.0.** This version has manual updates. Use the [v0.26.0 release](https://github.com/talha252/luxsin-x8/releases/tag/v0.26.0) once to update the same package. Keep your existing installation and its data.
- **Coming from the original v0.24.1 app.** Keep it installed. Its original feed cannot deliver this separate Android package. Follow the [migration guide](MIGRATION.md) to copy the library. The two apps have separate settings.
- **When a new version is available.** The app downloads it on your current connection, including mobile data. A short message appears once for each verified newer version. Open **App updates** to review the version, notes and digest. Finish any EQ audition before installing. If required, tap **Open Android settings**, allow X8 Monitor as an installation source and return. Tap **Install update** and confirm in Android. Reopen the app and check **Installed**.
- **If a check fails.** Use **Retry** when connected. If GitHub has no public index yet, the app reports the release as unavailable. Older releases and failed checks leave the installed app unchanged. A previously cached file cannot be installed after a failed check until verification succeeds.

### Public release verification

For an independent network check, compile [VerifyPublicRelease.java](../tests/com/lab/x8/VerifyPublicRelease.java) with the production Json.java and ReleaseFeed.java. Run its main class with `--live VERSION CODE SHA256` using the digest from the signing run. It checks the latest index and downloads the matching APK to a temporary file. Without network access, use `DIRECTORY VERSION CODE` to replay the downloaded index and APK. Verify the actual Android signer independently.

The app requests [X8-Monitor.json](https://github.com/talha252/luxsin-x8/releases/latest/download/X8-Monitor.json). The index includes the package, version code, three-part version name, file size, SHA-256 and a short note. The app derives the tagged APK path locally. It only accepts HTTPS redirects to this repository’s versioned index and release asset storage. The requests include no GitHub credential, audio, microphone measurements, presets or device address. Like any direct download, GitHub sees the phone’s public network address.

The index is limited to 16 KiB and the APK to 16 MiB. The updater verifies the size and SHA-256, Android package, current signing certificate, minimum Android version and both version fields. The code must increase. These checks repeat before handoff. On Android 12 or later, the installer session also verifies its own copy and explicitly [requires user action](https://developer.android.com/reference/android/content/pm/PackageInstaller.SessionParams#setRequireUserAction(int)). Older versions use a read-only content URI with the system installer. The app never runs a public installation merely because a check succeeded.

The [manual release workflow](../../.github/workflows/x8-build.yml) attaches the index, APK and checksums together. Retrieve them from the published release and compare both files with `SHA256SUMS`. Run [VerifyPublicRelease](../tests/com/lab/x8/VerifyPublicRelease.java) with the download directory, version and integer code to replay the public reader offline. Compile it with [Json](../src/com/lab/x8/Json.java) and [ReleaseFeed](../src/com/lab/x8/ReleaseFeed.java). Verify the downloaded certificate independently with Android Build Tools. [PublicReleaseTest](../tests/com/lab/x8/PublicReleaseTest.java) covers invalid destinations and manifests. [Startup tests](../tests/test_update_startup.py) cover launch checks, manual approval, pause, missing releases, stale downloads and rejection of a simulated signer mismatch. Actual installation requires a separate phone check.

## Original app archive

The rest of this guide describes the historical `com.lab.x8` client and its original feed, which remains at v0.24.1. These token and installer instructions apply only to that installation. The current repository is public. Never enter a token in the separate app.

Reopen X8 Monitor with **Automatic updates** enabled. Startup checks run from v0.15 onward. To inspect a version or retry a failure, use **App updates** or **… → App updates** while monitoring. The app reads the [original GitHub feed](../../distribution/android/stable.json) on main. Only a promoted version with a higher version code can appear as an upgrade. Source commits, tags and the candidate manifest do not change the phone's result.

Before a manual install, finish any [EQ audition](../../docs/EQ-Tutorial.md) and check the saved selection on the X8. Android may restart the app. An open editor draft lives in the current session. To keep a separate copy of saved AI EQ recipes and listening notes, [export the phone library](library.md#restore-and-privacy).

**Coming from v0.14.0** · Choose **Install update** once to get the current stable build directly. If the button says **Open Android settings**, tap it, allow X8 Monitor to install updates and come back to tap **Install update**. Reopen **App updates** to confirm the installed version. Keep your saved data in place. No X8 connection, reset or firmware update is required.

## One-time connection on the phone

1. Open **App updates** on the start screen or **… → App updates** while monitoring. Tap **Create token on GitHub**. This launches the external browser.
2. Use the **talha252** account and choose **Only select repositories → luxsin-x8**. Set repository **Contents** to **Read-only**. Leave other optional permissions off and choose an expiry date. Check these settings in GitHub. X8 Monitor can verify access to the feed but cannot check every permission attached to the token.
3. Return to X8 Monitor. Tap **Connect on this phone**, paste the fine-grained token into the native Android dialog and tap **Connect**. Keep the token private. Never put it into the AI EQ box, an issue or a chat. This first check uses the current network.
4. A successful read enables **Automatic updates**. Use **Check now → Install update** for the first upgrade from v0.14. On builds with the startup updater, tap **Allow installs in Android** if shown and allow X8 Monitor as an installation source.
5. With startup updates enabled, opening the app checks the feed, including on mobile data. A newer version downloads automatically. Android 12 and later can install a verified update without a tap when the OS allows. Approve the Android prompt if shown. Android may close X8 Monitor as it replaces it. Reopen it and check the version under **App updates**.

## Quiet updates in v0.17.1

Since v0.17.1, a quiet notification means the new package has passed verification. Confirm installation separately in **App updates**.

- While X8 Monitor is open, it checks every 15 minutes on the current connection, including mobile data. Leaving the app stops that timer. Opening it again after it has stopped triggers a launch check.
- A timed check can download and verify an update while you listen. It leaves installation for the next launch or an explicit **Install update**. Routine checks never put a banner or update dot on the dashboard.
- One quiet notification appears for each newly verified higher version. Tap it for **App updates**. Choose **Allow quiet notifications** there if Android has blocked them. Without permission, the app shows one short message after a successful foreground verification. A blocked background notice leaves that message available.
- **App updates** lists the installed version, the most recent version read from GitHub and the last successful feed check. After a failure, the last known version may be stale. Open this page to see the error and retry. An older download alone cannot trigger automatic installation.
- If Android reports that you cancelled the installation, **Install update** allows a manual retry. The same version will not automatically ask again. Disconnecting keeps only the two version numbers used to suppress repeat notices and prompts.
- Turn **Automatic updates** off to pause launch and timed checks, silence release notices and cancel the daily job. **Check now** still works on your current connection for a manual installation.

**Replace token** is for expiry or revocation. **Disconnect** removes the encrypted token, key and pending update from the phone and cancels scheduled checks. To invalidate a token at GitHub, delete it in [fine-grained token settings](https://github.com/settings/personal-access-tokens). This process leaves your X8 connection and saved EQ recipes alone.

## If Check now cannot find a version

| What you see | What to check |
| --- | --- |
| Same or newer version installed | Compare the installed version with the [live feed](../../distribution/android/stable.json). The updater skips identical or older releases. |
| The feed still lists an older release | Check [publication](https://github.com/talha252/luxsin-x8/actions/workflows/x8-approved.yml). A signed build can exist before the workflow promotes it. Replacing credentials will not advance the feed. |
| Connect GitHub or access denied | Follow [setup](#one-time-connection-on-the-phone). If access has expired or been revoked, use **Replace token** with read-only Contents access for this repository. |
| Network error or an old last check | Restore connectivity and use **Check now**. Manual checks do not wait for the daily background window. A failed check leaves availability unknown. |
| Verification failed | Stop and compare the approved digest, package and signer with the [delivery run](https://github.com/talha252/luxsin-x8/actions/workflows/x8-approved.yml). Keep the existing installation. |
| Update found but awaiting installation | Allow X8 Monitor as an installation source if prompted. Return to the app and tap **Install update**. Verify the version after reopening. |

## Delivery and trust

- The updater reads [stable.json](../../distribution/android/stable.json) and derives the versioned filename from a strict three-part numeric version. The only origin is the GitHub HTTPS [Contents API](https://docs.github.com/en/rest/repos/contents#get-repository-content) for this private repository on main. No remote URL, file path or installer choice is accepted. The Android client rejects redirects. Requests are read-only. GitHub sees the account and normal request metadata, including the phone's public network address. No X8 address, preset, diagnostic, AI prompt or audio metadata enters this client.
- Before setup the app makes no GitHub requests. The password field lives in an Android dialog with screen capture and autofill disabled. Only encrypted credential data and a fresh IV are persisted using AES-GCM with an [Android Keystore](https://developer.android.com/privacy-and-security/keystore) key. No token reaches the WebView. The UI has no programmatic clipboard read. Clear the clipboard after setup.
- The launch check runs when the main activity starts or reopens after being stopped. Returning from the lab, document picker, installer or permission screen does not launch a second check. A new launch invalidates stale callbacks. Only a foreground check can request an installation. Leaving during verification defers installation.
- The [JobScheduler](https://developer.android.com/reference/android/app/job/JobInfo.Builder#setPeriodic(long)) job requests a daily window on an unmetered network. The OS can defer this job. Its 12-hour duplicate check applies only to the job. It can stage a verified update and post a quiet notification if allowed. It never launches a screen or submits an installation session.
- The client bounds the index to 16 KiB and the APK to 16 MiB. The SHA-256 digest and size from the repository detect transfer problems. The APK signing certificate establishes the independent trust check. The package must be com.lab.x8, use the same current signing certificate, match both declared version values, support the phone and advance the installed version code. Treat release notes as informational text.
- The verifier atomically promotes a temporary file and checks the APK again at handoff. On API 31 and above, [PackageInstaller](https://developer.android.com/reference/android/content/pm/PackageInstaller.SessionParams#setRequireUserAction(int)) receives an app-only session. The updater hashes the session contents before commit. A private receiver handles the Android result. If Android requires approval, it opens once for that foreground launch. If the activity is gone the pending request is abandoned. An installation in progress blocks device writes.
- Android 8–11 and manual retries use a read-only content URI scoped to a verified file, with an explicit system installer. The private provider rechecks its digest before sharing the descriptor. Android controls [the source permission](https://developer.android.com/reference/android/content/pm/PackageManager#canRequestPackageInstalls()) and the final decision.
- INTERNET supports the X8 and private feed. ACCESS_NETWORK_STATE and RECEIVE_BOOT_COMPLETED support unmetered background scheduling across reboots. REQUEST_INSTALL_PACKAGES and UPDATE_PACKAGES_WITHOUT_USER_ACTION let Android consider self-updates. POST_NOTIFICATIONS supports quiet release notices. Android asks for this permission only when you choose **Allow quiet notifications**. No shared storage permission is used.

## Regression checks

Run `python3 android/tests/test_update_startup.py` with a JDK to exercise the current worker, feed reader and file handling. The test supplies a temporary Android environment, a fake signed-package verdict and local network fixtures. [UpdateLaunchTest](../tests/com/lab/x8/UpdateLaunchTest.java) exercises launch, cancellation, settings and resume with the real lifecycle policy.

After staging the actual signed candidate, run `python3 android/tests/run_native.py --approved` with the configured SDK. The [promotion tests](../tests/test_publish_approved.py) use a temporary copy of the stable pointer and check replay, a mismatched digest, a downgrade, a reused filename and a missing package. Running these tests leaves the remote feed alone.

For a device check, use the private feed to upgrade in place. Allow installs and verify that **Last successful check** advances after reopening the app. On the next release, check the new version and saved EQ library after Android replaces the package. Repeat with automatic updates disabled to verify that installation then needs a tap.

For a quiet-update test, leave the app open for one check interval after a new version is promoted. Expect a single notice, no dashboard banner and no automatic installation during the timed check. A second check for the same release should stay silent. Test again with notifications blocked on the next new version. An offline or rejected download should appear only as an error inside **App updates**.

## Approved builds

This section is for release maintainers. Record the version name, integer code, package, signer, APK byte count and SHA-256 separately for the signed build and the remote download. Check that the destination is still private and that any existing versioned files are preserved. If rebuilding changes the APK bytes, rerun the checks against the new artifact before promotion.

The owner has authorized automatic publication of signed X8 Monitor releases to this private Android feed. After the release checks pass, publish in the same task without a separate approval request. The [release instructions](../../AGENTS.md) keep firmware and development builds outside this process. Android controls installation on the phone.

Keep the signing key outside Git and CI. Record the tested APK’s version and SHA-256 in the [build report](../../reports/apk.txt). Run [prepare_update.py](../prepare_update.py) against that signed build with the recorded digest in `--approved-sha256` and a short ASCII summary in `--notes`. This validates the signing certificate, version, package and asset bytes and stages the immutable APK plus [approved.json](../approved.json). Commit the manifest, the corresponding source and the versioned APK to private main to trigger [automatic publication](../../.github/workflows/x8-approved.yml). A source-only commit leaves the feed unchanged.

[publish_approved.py](../publish_approved.py) independently validates the candidate against the committed app, its digest and the current stable version. It replays the proposed manifest and APK through Android's actual ReleaseFeed reader before changing stable.json. Repeating an identical release is harmless. Failed validation leaves the old update pointer intact.

After publication, retrieve the manifest and referenced APK from main into one temporary directory. Compile Json.java, ReleaseFeed.java and [VerifyPublishedFeed.java](../tests/com/lab/x8/VerifyPublishedFeed.java) together in a fresh JVM, and run `com.lab.x8.VerifyPublishedFeed` with the directory, expected version and integer version code. Verify the same APK with the original distribution certificate and compare its bytes with the approved artifact. Android checks for a higher integer version code. Phones already running the release should report that they are current.

Record the remote revision and the feed verification result in the release handover. Keep phone installation and retained settings as separate observations. For a failed or skipped workflow, use the recovery procedure in the [release instructions](../../AGENTS.md). A rejected artifact must pass validation before any promotion.

The [offline feed tests](../tests/com/lab/x8/ReleaseFeedTest.java) intercept every request. The [browser tests](../../tests/ui_soundware.py) supply synthetic native status, including failed checks and a simulated newer build. The [APK report](../../reports/apk.txt) records the signer and package. Real token access, Android Keystore, scheduling after reboot, installer approval and settings retention across an actual update require a phone test. The private stable.json file identifies the active release.
