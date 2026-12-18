# Retail X8 hardware evidence

18 December 2026 · The owner reports firmware 1.0.31.0. Board revision and installed DSP version remain unknown.

The public specifications and two verified download packages give us a software target. The items below distinguish evidence from the electrical details still required. The [hardware map](../reports/Luxsin-X8-Hardware-Map.json) records other static observations. The 64 MiB RAM limit favors IT9867. The NOR package declares 26.5 MiB before a zero-sized field. No actual pin, electrical state or flash address has been assigned.

| Area | Evidence | Missing information before hardware integration |
| --- | --- | --- |
| System controller | Both applications reference ITE SDK 2.4.8.0, the luxsin_x8 project, an it9860 graphics path and an OpenRTOS adapter. [ITE's IT986x overview](https://soc.ite.com.tw/upload/2020_07_142/ITE~AP~SoC~IT986x~Series~Introduction-EN-2020061620200721135452.pdf#page=5) motivates ARM926 emulation. | Exact chip and board spin, active kernel, memory map, compiler ABI, protected boot stages, debug and RAM execution support |
| Flash, RAM and backup | The two downloaded packages differ in size. The nested DSP manifest has seven entries. A [Luxsin forum response](https://forum.zidoo.tv/index.php?threads/question-about-the-luxsin-x8-firmware-update.103430/) associates a reported OTA freeze with limited free flash. | Physical capacity, RAM available, erase units, partitions, integrity protection and where factory calibration resides. Package size does not establish usable free space. |
| Panel and touch | [Luxsin](https://luxsinaudio.com/products/x8/) describes a 960 × 480 landscape screen. Both updates reference ITU and ft6336u. | Panel controller and bus, orientation and stride, pixel order, reset, backlight, touch mapping, button and rotary events. The lab RGB565 buffer is a test choice. |
| USB and audio DSP | The nested board label contains ATS3625. [Luxsin's USB explanation](https://forum.zidoo.tv/index.php?threads/which-usb-chip-built-into-x8.103466/) describes integration with its DSP. | Exact part and variant, control link, clock ownership, DSP firmware compatibility, USB and UAC startup. Leave DSP, USB and boot code unchanged. |
| DAC and clocks | Eight CS43198 devices, four per channel. The [X8 manual](https://cdn.shopify.com/s/files/1/0705/3112/1379/files/Luxsin_X8_Manual_Slim_20261023.pdf?v=1792741086) describes bypass for native DSD and PCM above 192 kHz in its HP-EQ discussion. | Physical routing, clock domains, converter sync, digital attenuation and format conversion. The DAC's own Direct DSD mode disables its volume control according to [Cirrus Logic, §4.2.1](https://statics.cirrus.com/pubs/proDatasheet/CS43198_DS1156F2.pdf). X8 bypass does not prove this chip mode is used. |
| Gain and analog outputs | Luxsin describes OPA1612 and TPA6120A2 stages, impedance sensing, three headphone jacks, RCA, XLR and combined line output. [Luxsin's preamp note](https://luxsinaudio.com/blogs/luxsin/understanding-pre-amp-logic-in-luxsin-eq-adjustments/) describes gain compensation. | Hardware mute, relay truth table, watchdog loss, impedance thresholds, actual gain compensation and DC/transient measurements. Never infer safe listening levels from the UI value. |
| Power and protection | Manufacturer lists independent supplies, selectable 12/15 V analog operation, voltage and current monitoring, 12 V triggers. | Power sequencing, rail interlocks, thermal and overcurrent thresholds, physical fail-safe, and trigger defaults. Do not assert a downstream amplifier trigger on reset. |
| Wireless and remote | The manual identifies QCC5125. The online specifications list SXW5125. [Official API notes](https://am.luxsinaudio.com/ota/202607/x8/4d2ab/README.md) describe Wi-Fi status and controls. | Resolve the Bluetooth label discrepancy by revision. Confirm Wi-Fi module, radio firmware ownership, IR codes and command arbitration. Neither a control API nor a model name identifies the bootloader. |

## Read-only baseline

For offline use the project needs no network access. The version reported from **About → My Device** is 1.0.31.0. The associated screen may show a MAC address. Only the version matters for this step.

Alternatively, on a trusted local network, the owner can save the response body of the documented **syncData** status request from their own X8. Use only the common status operation in the [vendor reference](https://am.luxsinaudio.com/ota/202607/x8/4d2ab/README.md). Keep the original file private. Other API actions can change live settings.

The local command `python3 -B tools/status.py /path/to/status.bin` parses that saved file without contacting the device. It emits only the expected model, raw integer firmware version and up to four numeric indicators for input, output, USB audio class and DSP. Exit code 2 indicates an unsupported file. The parser was tested with synthetic fixtures only. It cannot confirm the hardware revision, calibrations, actual gain or a recovery capability.

## Equipment protection

Keep headphones, powered monitors and downstream amplifiers disconnected during any eventual hardware development. In particular, the T5 and LYD 5 should never serve as test loads. Verify behavior using suitable dummy loads and measurement equipment on a qualified bench first. No opening of the retail unit is needed for this release.
