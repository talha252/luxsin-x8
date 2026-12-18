# X8 controller peripherals · 1.0.31.0 and 1.0.34.0

18 December 2026 · Offline comparison of the two public stock packages

**The strongest lead for audio initialization is a pair of DAC test diagnostics naming I2C0 and I2C2.** Both applications also contain separate CS43198 clock configuration and DAC mute thread labels. These clues give us specific questions for the board vendor. They do not establish which devices are wired to each bus, whether a diagnostic runs at boot, or how to keep the outputs physically muted.

The owner reports 1.0.31.0. The comparison uses downloaded packages. We have no readback from this unit. The [package inventory](../reports/stock.json), [earlier board analysis](board.md) and [hardware map](../reports/Luxsin-X8-Hardware-Map.json) remain separate from the [new controller comparison](../reports/peripheral-profile.json).

## What the two applications share

The controller application fingerprints differ. The set of 64 distinct SDK C source-path suffixes found by this check is identical. Six selected paths name command queue, AXI DMA, infrared, video memory, codec and USB host mass-storage code. A common path set does not establish identical code, active drivers or a particular silicon revision.

Of 27 selected exact string records, 21 appear once in each application. This is a targeted sample. The counts below cover only those selected records.

| Area | Shared evidence | Consequence for development |
| --- | --- | --- |
| DAC and control bus | I2C0 and I2C2 DAC tests, IIC initialization and negative acknowledgment errors, I²S DAC initialization, CS43198 clock setup, DAC mute thread | Distinguish a driver reply from independent evidence of clock lock and physical output inhibition. Ask which buses are populated and whether both participate in startup. |
| Display | Separate screen and backlight names, an LCD pitch alignment check and a MIPI disable label | Retain configurable pitch and orientation. The disable label cannot identify the panel interface. |
| Touch | FT6336U in the application, touch initialization completion and a wake-pin warning | The module name agrees with the earlier package configuration. Touch readiness merits its own future check. Pin assignments and fitted part remain open. |
| Storage | NOR initialization and ready-wait failure, plus a NAND device name | The package identifies a NOR target. A compiled NAND name alone cannot prove a second flash device or its capacity. |
| Watchdog | A watchdog device name and a DMA channel timeout diagnostic | Neither establishes an independent reset source, a physical failsafe, or an actual timeout. A DMA timeout could be local to a transfer. |
| Wi-Fi | Both success and failure diagnostics for SDIO Wi-Fi probing | Verify communication availability independently of audio readiness. A software probe cannot identify a radio module revision. |

## Which records differ

| Selected records | 1.0.31.0 | 1.0.34.0 |
| --- | ---: | ---: |
| USB standby mode setting plus separate connection and signal detection identifiers | 0 | 3 |
| Wi-Fi SDIO probe failure with module reset, and success with signal strength | 0 | 2 |
| Wi-Fi station link-down retry diagnostic | 1 | 0 |

The newer build distinguishes USB connection from signal detection in its labels. For a later stock comparison, observe whether the USB standby menu offers both choices. The build evidence leaves the default and actual behavior unresolved. The changed Wi-Fi messages also cannot show whether a retry path was added, replaced or renamed.

## How this relates to firmware lab 0.10

[The startup model](../src/startup.h) uses separate checks for inhibition, clock, panel, DSP and health, with a fresh observation accompanying each driver response. That order and the deadlines are engineering choices for the simulator. No stock startup sequence, physical mute signal, controller identity, flash layout or recovery method was inferred from these strings. No change to the current stock firmware is needed.

## Reproducibility

Run `python3 -B tools/peripheral_profile.py OLD.pkg NEW.pkg` from the project root with Python 3 and libucl1. Supply the two exact [public package versions](board.md). Either order produces the same JSON. Run `python3 -B -m unittest discover -s tests -p test_peripheral_profile.py` for package-independent tests.

1. [The pinned decoder](../tools/profile.py) checks the complete package SHA-256 against the two recorded values before decompression. It bounds all eight compressed blocks and checks the resulting 3,883,008-byte application against a second fingerprint. A match establishes equality with the reference bytes. It gives no signature or installation guarantee.
2. [The comparison](../tools/peripheral_profile.py) inspects the controller application in memory. It searches for NUL-terminated C path suffixes after the exact SDK root, deduplicates the suffixes, sorts them by byte and hashes them with a newline after each. This excludes other path forms and languages.
3. Each selected string must match an entire NUL-delimited record, including case, spacing and line endings. A zero count means only that this exact form was absent. Changed punctuation or compiler string pooling can affect the result.
4. The output contains counts, selected shared path names and fingerprints. No vendor program was executed or written to disk. The comparison does not inspect the separate DSP payload, program a device or require any network access.

## Backup settings and package sizes

The [package layout report](../reports/stock-layout.json) independently checks the size declarations against the resource group records and compares 14 selected key names. The 5,702-byte controller settings backup has the same SHA-256 in both packages. It contains separate volume, PEQ enable, PEQ selection and DSP enable fields for three output families.

| Output family | Volume | PEQ enable | PEQ selection | DSP enable |
| --- | --- | --- | --- | --- |
| XLR | `dacxlrvolume` | `xlr_peq_enable` | `xlr_peq_select` | `xlr_dsp_enable` |
| RCA | `dacrcavolume` | `rca_peq_enable` | `rca_peq_select` | `rca_dsp_enable` |
| Headphones | `dacheadsetvolume` | `hp_peq_enable` | `hp_peq_select` | `hp_dsp_enable` |

The two other selected fields are `dacbootvolume` and `dacoutput`. All 14 are names from the bundled backup. No owner settings were read. Key presence cannot establish live switching behavior, a numeric volume mapping, persistence across power loss or independent settings for each headphone jack. For future tests, keep XLR and headphone state separate and treat combined line output as an open question. The mere presence of a backup directory named B cannot establish dual-boot capability.

Luxsin's [release history](https://luxsinaudio.com/pages/download-for-x8/) describes headphone volume protection in 1.0.31.0 and two USB sleep detection modes in 1.0.32.0. The latter agrees with the newer controller's labels. The release notes also describe a 192 kHz playback fix in 1.0.33.0. A change found between 1.0.31.0 and 1.0.34.0 may originate in either intervening release.

| Component in the two downloads | 1.0.31.0 bytes | 1.0.34.0 bytes | Difference |
| --- | ---: | ---: | ---: |
| Initial controller region | 1,741,722 | 1,741,212 | −510 |
| MiSans Light font | 1,313,336 | 1,427,244 | +113,908 |
| Nested audio package | 939,008 | 948,224 | +9,216 |
| ITU display resource | 3,124,037 | 3,124,283 | +246 |
| Complete package | 7,331,170 | 7,454,030 | +122,860 |

The four differences reconcile the total growth. The font alone accounts for 92.7% of the net increase. A bigger update file gives no measurement of available storage. In each release, four group declarations match the header's 11,141,120, 13,631,488, 524,288 and zero bytes. The nonzero sizes plus the 2,490,368-byte header prefix declaration total 27,787,264 bytes. All 16 file records fall under the first group. The other three groups carry no file records in these packages. Zero remains uninterpreted. The declarations do not locate spare physical storage or identify a safe area to write.

Use `make stock-check OLD=/path/to/1.0.31.0.pkg NEW=/path/to/1.0.34.0.pkg` with libucl1 available. It repeats the existing inventory, pinned application check, group length checks and targeted peripheral comparisons. No downloads, contact with the device or vendor code execution are part of this target.
