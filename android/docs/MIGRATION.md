# Move your EQ library between X8 Monitor installations

**Check the installed version first.** Open **… → App updates**. Both apps use the name X8 Monitor. Only the original installation needs a library transfer.

| Your installed version | What to do |
| --- | --- |
| v0.25.0 (2500) · `com.talha252.x8monitor` | Make one manual in-place upgrade to [v0.26.0](https://github.com/talha252/luxsin-x8/releases/tag/v0.26.0). Keep the app installed. The package and signing identity stay the same, so you can skip the import below. |
| v0.26.0 (2600) or later · `com.talha252.x8monitor` | Leave **Check on launch** on or tap **Check now**. Review the available version and approve the installation in Android. [Update guide](../../GUIDE.md#app-updates) |
| v0.24.1 (2401) · `com.lab.x8` | **Keep the original app installed.** Follow the transfer steps below. Its [original feed](../../distribution/android/stable.json) stops at v0.24.1. The new app can sit alongside it. |

Before updating, finish any temporary audition, check your saved preset and export a private copy of the library. From v0.27.0, [Studio snapshots, interrupted drafts and blind history](library.md#studio-data) stay in the installation. A library backup excludes them. If Android rejects an in-place update, keep both the app and its data. Check the package, version and [signing identity](../BUILD.md#signing-identity) before retrying. After updating from v0.25.0, check the installed version, library, widget and settings before changing anything. Importing an older backup would replace newer local edits.

## In the original app

1. Check **App updates → Installed** for v0.24.1. Note any unsaved manual EQ edits. If a temporary preview is active, check the output and saved preset, then use **EQ presets → Live A/B → Hear A**. In the editor, **Done → Restore & discard** also discards the draft.
2. From the start screen, tap **EQ library** or **Resume library**, then **Backup → Export JSON**. Save `X8-Monitor-backup.json` in **Documents**. Keep this plain-text file private.
3. Tap **Choose a backup** and select that file. Compare **T5**, **LYD 5**, **A/B votes** and **Traces** under **Selected backup** with **On this phone**. Tap **Cancel** in the original app.
4. Take private screenshots of the phone settings you want to keep, including speaker calibration, usual volume marks, display units, seat readings and visualizer choices. Record the connection address separately if you need it. Keep credentials out of screenshots.

One file covers both models’ saved recipes, names, notes, selected curve pairs, A/B sessions, results and reduced room measurements. Keep the original measurement files separately.

## Check preset copies before removing the original app

Presets saved on the X8 stay there. For each output you use, check **EQ presets → Live A/B → Presets → View backup** and **Before last change**, if available. These snapshots belong to the original installation. Uninstalling it erases them. **Back up** saves another local snapshot for that output and can replace the previous manual copy.

If a preset exists only in a snapshot, keep the original app until you decide whether to recover it. **Recover as new → Review → Create preset** writes a new preset to the X8, requires a free slot and may change the active selection. There is no full preset bank export in the [library JSON](library.md).

## In the new app

1. Open **App updates** and look for `com.talha252.x8monitor`. Version 0.26.0 and later show **Check on launch** (**Açılışta kontrol et**). Version 0.25.0 shows **Manual updates** (**Elle güncelleme**). Neither needs a GitHub token. Export any existing destination library to a separate file first.
2. Open **EQ library → Backup → Choose a backup**. Select the original file and verify the four counts. **Replace library** replaces the entire destination library without merging. It leaves the X8 unchanged.
3. Check **Versions** and **A/B** for each model and **Room** for imported traces. Reconnect to the same unit with **Find X8** or its IP address and check the saved preset on each output. Relaunch and confirm the address and imported library remain available. Use one app at a time while auditioning or applying EQ.

The widget belongs to the app that created it. When adding a second widget, tap its dial and check **App updates** in the app it opens. Recreate phone preferences separately, including language, dial units, usual volume markers, speaker calibration, seat readings and visualizer settings. The file excludes connection details, update credentials, undo history, raw AI requests and unsaved edits.
