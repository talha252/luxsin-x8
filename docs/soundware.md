# Soundware · LYD 5 and T5 reference

**Soundware** is available offline from the start screen and the **…** menu. In AI EQ, tap **Listening on** to inspect the model selected for the draft. Switching the reference card preserves your draft and model choice. With a device session or a demo open, choose Vocal, Balanced or Bass trim from the card to compare that profile with the selected preset.

The X8 reports an output group. A jack cannot identify a particular speaker or headphone. Soundware uses the two models in this project. Product specifications are separate from the response of an EQ filter and from acoustic measurements at your seat.

| Reference | Details in the app | Manufacturer |
| --- | --- | --- |
| Dynaudio LYD 5 | Frequency limits and conditions, drivers, per-driver power, two-way crossover, line inputs, maximum pair SPL, enclosure, size and weight | [Product specifications](https://dynaudio.com/professional-audio/lyd/lyd-5) and [technical data](https://dynaudio.com/hubfs/Datasheet/spec_for_lyd5_2017_pdf.pdf?hsLang=en) |
| LYD 5 rear panel | Position, Bass Extension and Sound Balance. Knowing the distance to one wall alone does not establish the Free setting. | [LYD user manual, page 19](https://dynaudio.com/hubfs/Manuals/dynaudio_manuals_pro_audio_lyd_en.pdf?hsLang=en#page=19) |
| beyerdynamic T5, third generation | 32 Ω load, nominal 100 dB SPL at 1 mW, published bandwidth, 360 g without cable, angled drivers, cable and pads | [Technical data and FAQ](https://global.beyerdynamic.com/p/t5) |

## Reading the LYD 5 rear panel

The interactive [rear-panel drawing](../android/assets/lyd5-rear.svg) follows Dynaudio's [panel diagram and controls](https://dynaudio.com/hubfs/14515867/Manuals/dynaudio_manuals_pro_audio_lyd_en.pdf#page=10) and the [LYD 5 rear photograph](https://thumbs.static-thomann.de/thumb/padthumb600x600/pics/bdb/_38/385226/11182259_800.jpg). The switch group is enlarged for touch. Choose a switch and then tap a value below the illustration. Positions are temporary examples. Closing the Soundware view resets them.

| Physical switch | Top | Middle | Bottom |
| --- | --- | --- | --- |
| Sensitivity | +6 dB | 0 dB | −6 dB |
| Standby | On | — | Auto |
| Bass extension | +10 Hz | 0 Hz | −10 Hz |
| Sound balance | Bright | Neutral | Dark |
| Position | Wall | — | Free |

The printed switch labels remain in English. The captions and explanations follow the app language. The local diagram cannot detect or change either speaker and has no effect on comparison curves.

## Match the app to your equipment

| What you want to check | Where to look | What to verify yourself |
| --- | --- | --- |
| Speaker estimate | **Listening level → LYD 5 → Settings** | Match the sensitivity on both monitors and enter the distance to one speaker. The drawing does not set these values. |
| Automatic display | **Overview** and the home screen widget | Variable XLR uses LYD 5. Headphones use T5 and reported X8 gain. RCA has no automatic equipment estimate. |
| Headphone level | **Listening level → T5** | Supply average power or RMS voltage for one channel. The amplifier gain label alone cannot establish an SPL. |
| Room response | **EQ library → Room** | Import existing left and right traces. Record microphone placement, rear switches and any EQ active during measurement with the source files. |
| A listening comparison | **Overview → Edit EQ** | Check the output, selected preset, test passage and preamp. A model choice on the reference card never selects an X8 preset. |

For the LYD 5 setup with both rear switches at **−6 dB**, enter that value under [Listening level](../android/docs/levels.md#getting-an-estimate). The X8 dial can independently read **−32 dB**. The [EQ tutorial](EQ-Tutorial.md) explains how to compare two curves without confusing EQ trim with dial position. See the [library guide](../android/docs/library.md#lyd-5-measurements) for room overlays.

## Verification

[Soundware interaction tests](../tests/ui_soundware.py) exercise the rear switches with a simulated device. [Dial tests](../tests/ui_db.py) cover output changes. On a phone, check that closing the rear-panel diagram resets the illustration and leaves the stored speaker settings, AI EQ draft and X8 selection unchanged.
