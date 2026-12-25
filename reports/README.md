# Reading the evidence

[Quality report](../QA.md) · [EQ tutorial](../docs/EQ-Tutorial.md) · [Release history](../CHANGELOG.md) · [Original feed](../distribution/android/stable.json)

## v0.28.0 previews

[Signed release verification and Live EQ dispatch comparison](Android-v0.28.0.md)

[Output and goals](assistant-28.png) · [Band review](review-28.png) · [Optional ChatGPT handoff](chatgpt-28.png) · [Live EQ timing](timing-28.png)

The [assistant](../tests/ui_eq_assist.py) and [timing](../tests/ui_eq_timing.py) previews use simulated responses. Timing figures illustrate the display. Hardware and acoustic measurements remain open.

## v0.27.0 previews

| Open the screen | What to check |
| --- | --- |
| [Presets](presets-27.png) | Current X8 selection and the single switch between Presets, Edit and AI EQ |
| [EQ Studio](studio-27.png) | Selected band, active ruler, Live status and separate Apply action |
| [Full-screen graph](graph-27.png) | Individual responses, combined curve, modeled headroom and Look |
| [Look](look-27.png) · [Görünüm](look-tr-27.png) | Ten graph themes and the switch for individual band curves |
| [Band](band-27.png) | Hear a filter in context, bypass it or apply it alone |
| [History](history-27.png) | Undo, redo, working draft and named snapshots |
| [AI EQ](assist-27.png) | Current draft, proposed bands, preamp adjustment and local acceptance |
| [Blind A/B](blind-27.png) | Concealed order, estimated level gap and voting controls |

The [illustrated tutorial](../docs/EQ-Tutorial.md#practice-in-eq-studio) uses a simulated LYD 5 setup. These images demonstrate interface behavior. Listening and device persistence require a physical check.

## v0.26.0 previews

Open the [v0.26.0 verification report](Android-v0.26.0.md) for the signed APK, launch feed, tagged source and live retrieval checks.

The [rack](rack-26.png), [spectrum in landscape](spectrum-26.png) and [Turkish rack](rack-tr-26.png) use the silent demo. The [Overview](overview-26.png), [Audio](controls-26.png), [Display](display-26.png), [Turkish advanced settings](advanced-tr-26.png) and [launch checks](updates-26.png) show simulated readings and dates. The Overview dial uses a simulated listening profile. No screenshots use a recording, private address or real device report.

## Earlier releases

Open the [v0.25.0 release report](Android-v0.25.0.md) for the signed APK digest, certificate, source and original feed checks.

For the **v0.25.0 EQ interface**, see [EQ presets](eq-home-25.png), the [editor](eq-editor-25.png), [practice in English](practice-25.png) and [Turkish](practice-tr-25.png), and the headroom step in [English](headroom-25.png) and [Turkish](headroom-tr-25.png). These browser captures use synthetic data from the [earlier EQ and visualizer test](../QA.md#earlier-eq-and-visualizer-test). They illustrate the interface only. See [combined checks](../QA.md#checks-for-the-combined-build) for the separate `com.talha252.x8monitor` build with network recovery. Physical phone and X8 checks remain open.

For **v0.24.1**, start with the [APK report](apk.txt), [approved candidate](../android/approved.json) and [checksums](SHA256SUMS). Run `sha256sum -c reports/SHA256SUMS` from the repository root. The list covers the exact signed APK, approval, report and 16 screenshots. The last entry retains the v0.7.0 simulator hash with a corrected path. APKs before v0.24.1 are available in Git history only. The stable pointer is intentionally verified separately because promotion follows candidate validation.

| Group | Scope |
| --- | --- |
| [Welcome](welcome-0241.png) and [lesson](tutorial-0241.png) | Six screens each in English and Turkish, including [band editing](practice-0241.png), [headroom](headroom-0241.png), [comparison](compare-0241.png) and [practice review](review-0241.png). Turkish filenames include `-tr-`. |
| [Overview](overview-0241.png), [editor](editor-0241.png), [review](apply-0241.png) and [result](applied-0241.png) | App UI with a synthetic X8, 390 × 844 CSS pixels, using verified packaged assets. The address, names and readings are examples. |
| Older Android screenshots and text logs | Historical snapshots. Use the version in each filename, the linked release or the Git revision to identify their scope. Reproduce current tests using [QA](../QA.md). |
| Firmware maps, inventories and simulator evidence | Historical inputs and offline experiments. Preserve original hashes, labels, test results and unknowns. See [hardware boundaries](../docs/hardware.md) and [regression matrix](../docs/regressions.md). |

The [feed](../distribution/android/stable.json) identifies the version available to the original app. The separate app uses manual updates in v0.25.0. From v0.26.0 it checks [public releases](../android/docs/updates.md) when opened. **App updates** on the phone identifies the installation. Screenshots cannot establish an installation, a device write or an audible change.
