# Reading the evidence

[Quality report](../QA.md) · [EQ tutorial](../docs/EQ-Tutorial.md) · [Release history](../CHANGELOG.md) · [Update status](../distribution/android/stable.json)

For **v0.24.1**, start with the [APK report](apk.txt), [approved candidate](../android/approved.json) and [checksums](SHA256SUMS). Run `sha256sum -c reports/SHA256SUMS` from the repository root. The list covers the exact signed APK, approval, report and 16 screenshots. The last two entries retain the old v0.19.0 APK and v0.7.0 simulator hashes with corrected paths. The stable pointer is intentionally verified separately because promotion follows candidate validation.

| Group | Scope |
| --- | --- |
| [Welcome](welcome-0241.png) and [lesson](tutorial-0241.png) | Six screens each in English and Turkish, including [band editing](practice-0241.png), [headroom](headroom-0241.png), [comparison](compare-0241.png) and [practice review](review-0241.png). Turkish filenames include `-tr-`. |
| [Overview](overview-0241.png), [editor](editor-0241.png), [review](apply-0241.png) and [result](applied-0241.png) | App UI with a synthetic X8, 390 × 844 CSS pixels, using verified packaged assets. The address, names and readings are examples. |
| Older Android screenshots and text logs | Historical snapshots. Use the version in each filename, the linked release or the Git revision to identify their scope. Reproduce current tests using [QA](../QA.md). |
| Firmware maps, inventories and simulator evidence | Historical inputs and offline experiments. Preserve original hashes, labels, test results and unknowns. See [hardware boundaries](../docs/hardware.md) and [regression matrix](../docs/regressions.md). |

The [feed](../distribution/android/stable.json) identifies the version available to the private updater. **App updates** on the phone identifies the installation. Screenshots cannot establish an installation, a device write or an audible change.
