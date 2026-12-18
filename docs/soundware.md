# Soundware and the next Android improvements

**Soundware** is available offline from the start screen and the **…** menu. In AI EQ, tap **Listening on** to inspect the model selected for the draft. Switching the reference card preserves your draft and model choice. With a device session or a demo open, choose Vocal, Balanced or Bass trim from the card to compare that profile with the selected preset.

The X8 reports an output group. A jack cannot identify a particular speaker or headphone. Soundware uses the two models in this project. Product specifications are separate from the response of an EQ filter and from acoustic measurements at your seat.

| Reference | Details in the app | Manufacturer |
| --- | --- | --- |
| Dynaudio LYD 5 | Frequency limits and conditions, drivers, per-driver power, two-way crossover, line inputs, maximum pair SPL, enclosure, size and weight | [Product specifications](https://dynaudio.com/professional-audio/lyd/lyd-5) and [technical data](https://dynaudio.com/hubfs/Datasheet/spec_for_lyd5_2017_pdf.pdf?hsLang=en) |
| LYD 5 rear panel | Position, Bass Extension and Sound Balance. Knowing the distance to one wall alone does not establish the Free setting. | [LYD user manual, page 19](https://dynaudio.com/hubfs/Manuals/dynaudio_manuals_pro_audio_lyd_en.pdf?hsLang=en#page=19) |
| beyerdynamic T5, third generation | 32 Ω load, nominal 100 dB SPL at 1 mW, published bandwidth, 360 g without cable, angled drivers, cable and pads | [Technical data and FAQ](https://global.beyerdynamic.com/p/t5) |

## What is still missing

The following are recommendations for future work. The shipped app saves one EQ recipe per model and has a redacted connection report.

| Priority | Feature | First useful outcome |
| --- | --- | --- |
| 1 | Named versions, Undo and listening notes | Save two T5 drafts side by side, mark the preferred one, then restore the previous version without retyping it. [Vision Correct Lab](https://github.com/talha252/vision-correct-lab#current-experience) already supports guided comparisons and Undo. |
| 2 | Backup, restore and resume | Move an EQ library with versioned JSON and reopen the previous comparison. Exclude tokens, connection data and raw assistant prompts. [Yazı Atlası](https://github.com/talha252/atlas) has a notebook backup and local resume behavior. |
| 3 | Measurement overlay | Import left and right room traces, retain microphone position and speaker switch settings, and compare the predicted EQ change separately from measured data. |
| 4 | Turkish interface | Translate navigation, settings and error messages. X8 Monitor currently understands Turkish offline EQ requests while its interface remains in English. |
