# Move your EQ library between X8 Monitor installations

**Keep the original app installed.** X8 Monitor v0.25.0 (2500) uses `com.talha252.x8monitor`. It can sit alongside v0.24.1 (`com.lab.x8`) under the same name, **X8 Monitor**. The [original feed](../../distribution/android/stable.json) stays at v0.24.1 (2401). **Check now** in the original app cannot install the separate app.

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

1. Open **App updates** and look for **Manual updates** (**Elle güncelleme**) and `com.talha252.x8monitor`. This installation needs no GitHub token. Identify it by package even if both apps show the same version. Export any existing destination library to a separate file first.
2. Open **EQ library → Backup → Choose a backup**. Select the original file and verify the four counts. **Replace library** replaces the entire destination library without merging. It leaves the X8 unchanged.
3. Check **Versions** and **A/B** for each model and **Room** for imported traces. Reconnect to the same unit with **Find X8** or its IP address and check the saved preset on each output. Relaunch and confirm the address and imported library remain available. Use one app at a time while auditioning or applying EQ.

The widget belongs to the app that created it. When adding a second widget, tap its dial and check **App updates** in the app it opens. Recreate phone preferences separately, including language, dial units, usual volume markers, speaker calibration, seat readings and visualizer settings. The file excludes connection details, update credentials, undo history, raw AI requests and unsaved edits.
