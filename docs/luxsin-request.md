# X8 developer inquiry

Unsent draft · [support@luxsinaudio.com](mailto:support@luxsinaudio.com) · [Official contact](https://luxsinaudio.com/pages/contact-us)

Before sending, recheck the [controller version](hardware.md#identifying-the-unit-without-moving-it) and the [open recovery questions](stock-recovery.md). Update the version if needed and replace the signature. Leave out serial numbers, network details and unredacted photos.

---

**Subject** — Luxsin X8 developer access and recovery before a display-only test

Hello Luxsin team,

I own a retail X8 and am developing a small C display diagnostic for personal use. The last controller version I recorded was 1.0.31.0. I want to keep the original firmware recoverable and leave the audio stages disabled during development. Both public releases 1.0.31.0 and 1.0.34.0 reference ITE SDK 2.4.8.0, an it9860 graphics driver and an OpenRTOS adapter.

Could your engineering team help clarify the following?

1. Can I identify the board revision and display controller without opening the unit? Is an SDK, board support package, display sample or matching evaluation kit available? For the panel, could you specify the native orientation, pixel format, byte order, row stride and supported frame swap method?
2. Do you support RAM-only execution or a vendor-approved development image? Can the UI be tested independently of the USB and audio DSP firmware?
3. Does rear Reset with USB start from an independent recovery stage if the main application or display fails? Is there a documented recovery indication without the screen?
4. Can I reinstall the same version or roll back? How can I read the running DSP version? If it is newer than the restore package, which controller and DSP combinations are supported and what happens to factory calibration? Are separate application slots and automatic fallback supported?
5. How can a development build keep headphone and line outputs physically muted through power-up, a crash and reset?

A reference to a developer or service document would be very helpful.

Thank you,
[Name]
