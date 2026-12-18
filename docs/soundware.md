# Soundware and the next Android improvements

**Soundware** is available offline from the start screen and the **…** menu. In AI EQ, tap **Listening on** to inspect the model selected for the draft. Switching the reference card preserves your draft and model choice. With a device session or a demo open, choose Vocal, Balanced or Bass trim from the card to compare that profile with the selected preset.

The X8 reports an output group. A jack cannot identify a particular speaker or headphone. Soundware uses the two models in this project. Product specifications are separate from the response of an EQ filter and from acoustic measurements at your seat.

| Reference | Details in the app | Manufacturer |
| --- | --- | --- |
| Dynaudio LYD 5 | Frequency limits and conditions, drivers, per-driver power, two-way crossover, line inputs, maximum pair SPL, enclosure, size and weight | [Product specifications](https://dynaudio.com/professional-audio/lyd/lyd-5) and [technical data](https://dynaudio.com/hubfs/Datasheet/spec_for_lyd5_2017_pdf.pdf?hsLang=en) |
| LYD 5 rear panel | Position, Bass Extension and Sound Balance. Knowing the distance to one wall alone does not establish the Free setting. | [LYD user manual, page 19](https://dynaudio.com/hubfs/Manuals/dynaudio_manuals_pro_audio_lyd_en.pdf?hsLang=en#page=19) |
| beyerdynamic T5, third generation | 32 Ω load, nominal 100 dB SPL at 1 mW, published bandwidth, 360 g without cable, angled drivers, cable and pads | [Technical data and FAQ](https://global.beyerdynamic.com/p/t5) |

## Rear panel in Android 0.12

The interactive [rear-panel drawing](../android/assets/lyd5-rear.svg) follows Dynaudio's [panel diagram and controls](https://dynaudio.com/hubfs/14515867/Manuals/dynaudio_manuals_pro_audio_lyd_en.pdf#page=10) and the [LYD 5 rear photograph](https://thumbs.static-thomann.de/thumb/padthumb600x600/pics/bdb/_38/385226/11182259_800.jpg). The switch group is enlarged for touch. Choose a switch and then tap a value below the illustration. Positions are temporary examples. Closing the Soundware view resets them.

| Physical switch | Top | Middle | Bottom |
| --- | --- | --- | --- |
| Sensitivity | +6 dB | 0 dB | −6 dB |
| Standby | On | — | Auto |
| Bass extension | +10 Hz | 0 Hz | −10 Hz |
| Sound balance | Bright | Neutral | Dark |
| Position | Wall | — | Free |

The printed switch labels remain in English. The captions and explanations follow the app language. The local diagram cannot detect or change either speaker and has no effect on comparison curves.

## Android 0.11 implementation

All five priorities now have working Android flows. See the [EQ library guide](../android/docs/library.md) for the tested scope and phone verification steps.

| Priority | Feature | First useful outcome |
| --- | --- | --- |
| 1 | Named versions, Undo and listening notes | Save two T5 drafts side by side, mark the preferred one, then restore the previous version without retyping it. [Vision Correct Lab](https://github.com/talha252/vision-correct-lab#current-experience) already supports guided comparisons and Undo. |
| 2 | Backup, restore and resume | Export the library as versioned JSON and reopen the previous comparison. Exclude tokens, connection data and raw assistant prompts. [Yazı Atlası](https://github.com/talha252/atlas) has a notebook backup and local resume behavior. |
| 3 | Measurement overlay | Import left and right LYD 5 room traces and overlay the predicted EQ change. Keep mic placement and rear switch settings with the original file. |
| 4 | Turkish interface | Switch between Turkish and English. Device data and protocol text stay unchanged. |
| 5 | Guided A/B | Manually switch between two existing X8 presets, mark both as heard and save a preference or tie. |
