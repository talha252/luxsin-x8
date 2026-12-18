# Retail X8 hardware evidence

18 December 2026 · The owner reports firmware 1.0.31.0. Board revision and installed DSP version remain unknown.

The public specifications and [two downloaded packages](board.md) establish a software reference. The local hashes identify the files used for comparison. The items below distinguish evidence from the electrical details still required. The [hardware map](../reports/Luxsin-X8-Hardware-Map.json) records other static observations. A 64 MiB limit in the software makes IT9867 a candidate. The actual RAM capacity and fitted controller still need confirmation. The NOR package declares 26.5 MiB before a zero-sized field. No actual pin, electrical state or flash address has been assigned.

| Area | Evidence | Missing information before hardware integration |
| --- | --- | --- |
| System controller | Both applications reference ITE SDK 2.4.8.0, the luxsin_x8 project, an it9860 graphics path and an OpenRTOS adapter. [ITE's IT986x overview](https://soc.ite.com.tw/upload/2020_07_142/ITE~AP~SoC~IT986x~Series~Introduction-EN-2020061620200721135452.pdf#page=5) motivates ARM926 emulation. | Exact chip and board spin, active kernel, memory map, compiler ABI, protected boot stages, debug and RAM execution support |
| Flash, RAM and backup | The two downloaded packages differ in size. The nested DSP manifest has seven entries. A [Luxsin forum response](https://forum.zidoo.tv/index.php?threads/question-about-the-luxsin-x8-firmware-update.103430/) associates a reported OTA freeze with limited free flash. | Physical capacity, RAM available, erase units, partitions, integrity protection and where factory calibration resides. Package size does not establish usable free space. |
| Panel and touch | [Luxsin](https://luxsinaudio.com/products/x8/) describes a 960 × 480 landscape screen. Both updates reference ITU and ft6336u. | Panel controller and bus, orientation and stride, pixel order, reset, backlight, touch mapping, button and rotary events. The [display lab](display-port.md) exercises 48 possible layouts without selecting a hardware default. |
| USB and audio DSP | The nested board label contains ATS3625. [Luxsin's USB explanation](https://forum.zidoo.tv/index.php?threads/which-usb-chip-built-into-x8.103466/) describes integration with its DSP. | Exact part and variant, control link, clock ownership, DSP firmware compatibility, USB and UAC startup. Leave DSP, USB and boot code unchanged. |
| DAC and clocks | Eight CS43198 devices, four per channel. The [X8 manual](https://cdn.shopify.com/s/files/1/0705/3112/1379/files/Luxsin_X8_Manual_Slim_20261023.pdf?v=1792741086) describes bypass for native DSD and PCM above 192 kHz in its HP-EQ discussion. | Physical routing, clock domains, converter sync, digital attenuation and format conversion. The DAC's own Direct DSD mode disables its volume control according to [Cirrus Logic, §4.2.1](https://statics.cirrus.com/pubs/proDatasheet/CS43198_DS1156F2.pdf). X8 bypass does not prove this chip mode is used. |
| Gain and analog outputs | Luxsin describes OPA1612 and TPA6120A2 stages, impedance sensing, three headphone jacks, RCA, XLR and combined line output. [Luxsin's preamp note](https://luxsinaudio.com/blogs/luxsin/understanding-pre-amp-logic-in-luxsin-eq-adjustments/) describes gain compensation. | Hardware mute, relay truth table, watchdog loss, impedance thresholds, actual gain compensation and DC/transient measurements. Never infer safe listening levels from the UI value. |
| Power and protection | Manufacturer lists independent supplies, selectable 12/15 V analog operation, voltage and current monitoring, 12 V triggers. | Power sequencing, rail interlocks, thermal and overcurrent thresholds, physical fail-safe, and trigger defaults. Do not assert a downstream amplifier trigger on reset. |
| Wireless and remote | [Luxsin’s Wi-Fi note](https://luxsinaudio.com/blogs/luxsin/wi-fi-connectivity-on-luxsin-x8-x9) specifies AP6256 for X8 and X9. The manual identifies QCC5125. The online specifications list SXW5125. [Official API notes](https://am.luxsinaudio.com/ota/202607/x8/4d2ab/README.md) describe Wi-Fi status and controls. | Resolve the Bluetooth label discrepancy by revision. Confirm the installed revision, radio firmware ownership, IR codes and command arbitration. Neither a control API nor a model name identifies the bootloader. |

## Identifying the unit without moving it

1. **About → My Device**. Crop to **Model** and **Firmware Version**. If the display separately labels DSP, HW or PCB revisions, keep those headings and values. The [manual, printed page 25](https://cdn.shopify.com/s/files/1/0705/3112/1379/files/Luxsin_X8_Manual_Slim_20261023.pdf?v=1792741086#page=28) also lists Bluetooth and MAC information. Exclude those fields.
2. **Rear panel, only if already visible**. Keep any model, HW, PCB or REV text and its heading. Cover serial numbers, barcodes, QR codes, IP and MAC addresses and network names. No revision marking is a useful observation too. No need to tilt the unit, unplug cables or enter upgrade or reset menus.

The [X8 regulatory label drawing](https://device.report/m/efccafaa31a4db626c143a4f69fbd026d4fb2965767e16ce3d610d77450abb0e.pdf) places the product label on the underside between the feet. Its artwork shows model X8 and FCC ID 2BUL2-X8, with no HW or PCB version. This drawing describes the filed sample. The [internal photo exhibit index](https://fccid.io/2BUL2-X8/Internal-Photos/Int-photo-9114045) identifies document 9114045. Its photos remain unreviewed. No chip identification was inferred from the index.

### Recording the observations

Keep original photos out of the repository. Hand-transcribe the cropped fields into a local JSON file under the ignored build directory. No photo, image metadata, free text, serial or address is needed. This example uses only the existing owner report, with no invented revision.

```json
{"about":{"model":"X8","controller_version":"1.0.31.0"}}
```

Run `python3 -B tools/board_record.py build/record.json`. The [record checker](../tools/board_record.py) reads a local text file of at most 2,048 bytes and rejects symbolic links. It prints JSON to standard output. Exit 2 means unsupported structure, values or file. It accepts short revision codes, stock versions of the form 1.0.N.0 and optional DSP codes. A syntactically valid record can still contain disagreements.

| Field | About | Rear | Interpretation |
| --- | --- | --- | --- |
| `model` | Required | Optional | Only X8 accepted. Check other labels separately. |
| `controller_version` | Required | Omit | Compare against the earlier 1.0.31.0 owner report. |
| `dsp_version` | Optional | Omit | Only if explicitly identified. A package marker cannot fill this in. |
| `hardware_revision`, `pcb_revision` | Optional | Optional | Compare only matching headings. |
| `revision` | Omit | Optional | A generic REV label may refer to the enclosure. |

Use the top-level key `rear` for the optional second object. Preserve leading zeros as strings. Omit any absent or unclear marking. Read the `checks` section even if the command succeeded.

| Result | What to do |
| --- | --- |
| `not_reported` or `single_source` | Leave the comparison open. A field was absent from both sources or present in only one. |
| `match` or `conflict` for revision fields | Record agreement or recheck the two labels. Avoid inferring a PCB revision from a generic enclosure marking. |
| `different` for `controller_vs_owner_report` | Review the transcription and version-specific notes. This compares the entry with the historical 1.0.31.0 report only. |

Even matching headings leave the board, controller, boot method, physical mute and recovery unverified. The checker never modifies the hardware map, sets a firmware profile or grants execution.

## Read-only baseline

For offline use the project needs no network access. The owner recorded 1.0.31.0 from **About → My Device**. The associated screen may show a MAC address. Only the version matters for this step.

Alternatively, on a trusted local network, the owner can save the response body of the documented **syncData** status request from their own X8. Use only the common status operation in the [vendor reference](https://am.luxsinaudio.com/ota/202607/x8/4d2ab/README.md). Keep the original file private. Other API actions can change live settings.

The local command `python3 -B tools/status.py /path/to/status.bin` parses that saved file without contacting the device. The [parser](../tools/status.py) limits both input and expanded data to 256 KiB. It returns `device` and the raw integer `version`, plus any supported `input`, `output`, `uac_ver` and `dsp_enable` indicators present. Keep `version` as reported. `dsp_enable` describes a switch and cannot establish the installed DSP version. Exit code 2 indicates an unsupported file. The parser was tested with synthetic fixtures only. It cannot confirm the hardware revision, calibrations, actual gain or a recovery capability.

Run `python3 -B -m unittest discover -s tests -p 'test_board_record.py'` and `python3 -B -m unittest discover -s tests -p 'test_status.py'` from the repository root to check the offline readers with synthetic data.

## Equipment protection

Keep headphones, powered monitors and downstream amplifiers disconnected during any eventual hardware development. In particular, the T5 and LYD 5 should never serve as test loads. Verify behavior using suitable dummy loads and measurement equipment on a qualified bench first. No opening of the retail unit is needed for this release.
