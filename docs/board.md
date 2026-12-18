# What the two X8 updates tell us

The public [X8 manual](https://cdn.shopify.com/s/files/1/0705/3112/1379/files/Luxsin_X8_Manual_Slim_20261023.pdf?v=1792741086) describes a 480 × 960 touch display, a HiFi-5 DSP and ARM STAR audio architecture, eight CS43198 converters, and USB-A local updates. The manufacturer also provides an [X8 overview](https://luxsinaudio.com/products/x8) and a [release history](https://luxsinaudio.com/pages/download-for-x8/).

## Direct observations on 17 December 2026

The two complete files came from links on the manufacturer's X8 page. The [package comparison](../reports/stock.json) records the exact URLs and locally computed SHA-256 values. The [software profile](../reports/profile.json) captures additional evidence from the two files. These results identify the samples used in this analysis. No vendor signing key or signature policy was established.

| Observation | 1.0.31.0 | 1.0.34.0 |
| --- | ---: | ---: |
| Package bytes | 7,331,170 | 7,454,030 |
| Initial SMEDIA02 region, bytes | 1,741,722 | 1,741,212 |
| UI resource /template.itu, bytes | 3,124,037 | 3,124,283 |
| Nested /ota/paw.bin, bytes | 939,008 | 948,224 |
| Nested manifest build | V2.3.0_2609181052 | V2.3.0_2610140153 |
| /ota/paw_version.txt | 354 | 359 |
| Touch configuration module | ft6336u | ft6336u |

## Display software identification

Both packages contain an ITE Tech marker, an ITU resource and a separate AOTA update. In both releases the application contains the following paths under `/SDK_V2.4.8.0/ite_sdk/`.

| Relative path | What it tells us |
| --- | --- |
| `project/luxsin_x8/backup.c` | The build refers to an X8-specific project. |
| `sdk/itu/share/itu_renderer/it9860/itu_m2d.c` | The GUI uses the ITU software tree and includes an it9860 graphics driver reference. The same directory label occurs in image processing and JPEG paths. |
| `sdk/driver/itp/itp_posix_openrtos.c` | The build references an OpenRTOS adapter. The exact running kernel and its version remain unknown. |

For reproducibility, the optional profile check accepts only the two known downloads. It reads eight compressed blocks into memory per application, verifies the 3,883,008-byte result against a locally computed fingerprint, and checks the three markers. [Community format notes](https://github.com/v3l0c1r4pt0r/lkv-wiki/wiki/Compression) suggested the UCL decoder. The tool does not execute vendor code.

Use the **ITE IT986x family** as a working lead. [ITE's family overview](https://soc.ite.com.tw/upload/2020_07_142/ITE~AP~SoC~IT986x~Series~Introduction-EN-2020061620200721135452.pdf#page=5) describes dual ARM926 cores, which supports the choice of emulator. A driver directory can serve multiple parts. It cannot identify a specific retail chip, the OS build, or a compatible evaluation board. [ITE's development guide](https://soc.ite.com.tw/upload/2022_07_272/ITE%2ASoC%2AIDE%2AIntroduction.pdf) describes the UI tools. [Luxsin's product page](https://luxsinaudio.com/products/x8/) describes the panel in landscape as 960 × 480. Its actual memory format and orientation still need a board support package.

## Audio update

Both nested XML manifests name the target `dsp_eversolo_PRO_ATS3625_Vxxx`. The [Actions processor family](https://www.actionstech.com/index.php?id=3579&siteId=4) includes ATS3625N. A product family match alone cannot establish which silicon variant is fitted. Neither the board label nor the shared resource names establish compatibility with other Eversolo or Luxsin models.

The app.bin, sdfs_k.bin and param.bin entries changed by SHA-256. The other four nested entries were identical across these downloads. All seven payloads in each image matched their recorded CRC32 and manifest sizes. The nested data area and XML also passed their CRC checks. Checksums help detect data corruption. They do not tell us whether the X8 accepts third-party builds. The two releases contain different UI resource bytes, with no evidence that the UI can be installed separately.

## Next on-device milestone

1. Review the [unsent Luxsin inquiry](luxsin-request.md) for [Luxsin support](https://luxsinaudio.com/pages/contact-us). Request the board revision, controller, matching ITE 2.4.8.0 SDK or compatible release, board support package, display sample and supported loading procedure. The separate [ITE draft](ite-request.md) asks about evaluation hardware once the controller is confirmed.
2. [Record available labels](hardware.md#identifying-the-unit-without-moving-it) and seek confirmation of the board revision and running DSP. The owner reported controller version 1.0.31.0. See [stock recovery](stock-recovery.md) for the version-dependent DSP update decision. Keep serial and network identifiers private. No version assumption is needed for offline tests.
3. Verify the vendor's development and recovery procedure for this revision. The manual describes a reset-assisted USB update. It gives no assurance that a non-booting unit can be recovered or that downgrades work. The [normal update guide](https://luxsinaudio.com/blogs/luxsin/update-firmware-on-your-luxsin-device/) only covers vendor updates. A settings backup cannot restore boot firmware.
4. Prefer a documented volatile run on a matching development board with outputs inhibited. Confirm the vendor example first. Use the SDK clock and frame presentation calls to adapt the portable module. Check stride, rotation, pixel order, cache handling, memory and refresh rate. Use a smaller tiled buffer if full-frame storage is unavailable.
5. For an eventual supported hardware test, disconnect headphones, active monitors and downstream amplifiers. Verify the mute state independently before running original code. Success means the physical X8 shows the unique build ID, advances through a minute boundary and returns to the original working firmware using the verified procedure. Leave DSP and gain changes for a separate milestone.

This comparison used local files only. No retail unit was accessed and no X8 firmware package was created or installed.
