# What can recover a stock X8?

**Baseline 1.0.31.0** as reported by the owner on 18 December 2026. The comparison uses public 1.0.34.0. Evidence comes from offline static analysis of the two [Luxsin packages](https://luxsinaudio.com/pages/download-for-x8/) and the [X8 manual](https://cdn.shopify.com/s/files/1/0705/3112/1379/files/Luxsin_X8_Manual_Slim_20261023.pdf?v=1792741086). No board was connected, no update was performed and no rescue combination was tried.

This is a historical assessment of the [two package samples](board.md). The [offline supervisor](recovery.md) models a proposed recovery design. [Android app updates](../android/docs/updates.md) have a separate installation path.

## Main finding

The normal controller update path may leave a newer DSP installed. An older controller package cannot be treated as a guaranteed full-system rollback. Keep the stock DSP unchanged for the first controller trials. Record and validate the actual controller, DSP, configuration schema and calibration as a compatible set before enabling audio.

The 1.0.31.0 package contains a DSP version marker of **354**. In 1.0.34.0 it is **359**. These are values from paw_version.txt, independent of both controller version numbers and the build strings in the DSP manifests. They do not reveal the version actually installed on the owner's DSP.

After the controller update succeeds in the traced application path, a separate function reads the packaged marker and compares it to a local value. If the local value is greater than or equal to the packaged value, the function returns without starting this DSP update. A lower local value can enter the DSP task if it is idle. For example, a reported local value of 359 with a packaged value of 354 takes the skip branch. That example describes one code path. It does not prove that the X8 accepts a downgrade, that a particular combination is incompatible, or that rear Reset uses the same code.

## Separate operations

| Operation | Evidence | Limit |
| --- | --- | --- |
| Factory reset in the UI | The reset confirmation handler requests a mode that leads to the A:/backup directory in the application. | Restoring defaults does not establish a boot image restore. |
| User settings restore | A separate confirmation mode uses a recover directory, with a defaults branch. | No evidence that a settings snapshot includes boot code or all factory data. |
| Local update through the UI | The local update button checks for the X8 package. The event handler requests output shutdown, chooses a local or staged file and calls a package update function. A CRC check precedes package handling. | Depends on running application code. CRC can detect accidental corruption. It cannot establish a supported custom image policy. |
| Additional update dispatcher | A separate path after the UI loop can search for the package and run an upgrade. | This code also lives in the application. Its presence cannot establish a rescue path outside the application. |
| Rear Reset during power-on | The manual describes a USB upgrade triggered at startup, using the logo as a timing cue on printed page 6. | Which stage owns this action is unknown. Same-version reinstall, downgrade, screenless rescue and calibration preservation remain unverified. The action may start writing immediately. |

The [vendor troubleshooting guide](https://luxsinaudio.com/blogs/luxsin/luxsin-device-firmware-update-troubleshooting-guide) covers interrupted downloads and free space. An [owner discussion](https://forum.zidoo.tv/index.php?threads/x8-freezing-on-splash-screen-cant-reset.102808/) describes a frozen splash screen and a reported recovery. Reaching a splash screen already implies some boot code runs. That report cannot establish recovery with a missing controller application.

## Trace ledger

Hex values below are file offsets into the **decompressed controller applications**. They locate the observations for review. They have no physical write or pin meaning. Both application fingerprints and package SHA-256 values are recorded in [profile.json](../reports/profile.json). The optional profile command checks the decompressed bytes and selected SDK markers. The branch interpretations below were reviewed manually.

| Observation | 1.0.31.0 | 1.0.34.0 |
| --- | --- | --- |
| Menu reset confirmation log | 0x100198 | 0x0B70A8 |
| Default directory reference | 0x142A58 | 0x141564 |
| Restore directory reference | 0x1428D0 | 0x1413DC |
| Local update package lookup | 0x105B08 | 0x0BC728 |
| Output shutdown request during update | 0x0A76D8 | 0x1131E4 |
| Selected package handler call | 0x0A7750 | 0x11325C |
| Controller package check call | 0x105DA8 | 0x0BC9C8 |
| Success path invokes DSP version logic | 0x105DE4 | 0x0BCA04 |
| DSP package marker reference | 0x0E29E8 | 0x0FBDAC |
| Local versus package marker comparison | 0x0E2AA8 | 0x0FBE6C |
| Alternate search dispatcher call | 0x0BF4C0 | 0x0CDB24 |

## What would resolve the remaining uncertainty?

1. A vendor boot diagram or service specification identifying the first code that handles the rear switch and its operating dependencies.
2. A board-specific inventory of the restore image, supported version pairs, protected manufacturing data and a documented way to read the running DSP identity.
3. A recorded, repeatable recovery on a matching spare with no working main application. Record time to restore, required steps, feedback when the screen is unavailable and successful cold boot with the network disconnected.
4. Evidence of physical silence and trigger inhibition across failure and reset before testing any original application. A scope or analyzer on suitable loads must establish the result. Software states alone cannot.

The original study kept the retail unit on its reported baseline. Leave installed firmware untouched during offline work, even if the current version differs. Record any changes in a private [hardware record](hardware.md#identifying-the-unit-without-moving-it). The [unsent Luxsin inquiry](luxsin-request.md) collects the outstanding questions. No firmware image is included.
