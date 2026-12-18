# Headphone and monitor EQ

**[Speech, Stadium and Music](Listening.md)** · Six listening recipes for the two output models. These are separate from the Vocal, Balanced and Bass trim profiles below.

These are independent listening profiles for the Beyerdynamic T5 3rd Generation and Dynaudio LYD 5. Each output has three choices. Vocal reduces upper bass and adds presence. Balanced keeps more warmth. Bass trim leaves the upper mids alone. The monitor profiles are preference adjustments and assume no measured room correction.

## Use a profile in X8 Monitor

1. Confirm **LYD 5** on variable XLR or **T5** on headphones. For a visual check only, use **Compare EQ** or compare two curves in **EQ library → Versions**.
2. To adjust a profile, open **Overview → Edit EQ**. In the source list, choose **Phone** and the profile name. A remains the X8 preset selected at the start. B is the editable profile. The original bank stays intact.
3. On a supported live connection, tap **Edited** to audition B and **Original** to compare. **Apply on X8** asks you to review an existing match or a new preset. Check PEQ separately. The [EQ tutorial](../docs/EQ-Tutorial.md) covers the full sequence and how to return. Manual transfer is optional.

## Profile data and verification

The Android app loads a local, read-only copy from [profiles.js](../android/assets/profiles.js). The app compares any local entry against a fresh X8 preset or the demo. The bank never augments the returned device array. The connector uses separate status and PEQ requests. If counters, selected indexes or enable flags disagree, it requests one fresh pair before requiring a manual refresh. An identity mismatch ends the session.

- [Profile-Bank.json](Profile-Bank.json) contains the names, filters, listening notes and Batch Edit text. Run `python3 tools/pack_profiles.py` from the repository root after editing. Update the matching text files and numerical checks with the same values. Verify the packaged asset with `python3 tools/pack_profiles.py --check` and the six profiles and companion files with `node tests/check_profiles.mjs`.
- [Luxsin-Batch-Edit](Luxsin-Batch-Edit) contains 11 lines per preset. In the stock Luxsin controller create a new blank preset before using Batch Edit, which replaces the current entry. Check the output, manual preamp and all filters at low volume. These blocks match the hosted editor syntax. Saving on 1.0.31.0 remains unverified.
- [EqualizerAPO](EqualizerAPO) has separate desktop files. Use just one EQ stage to avoid doubling the effect.
- [Manual entry](X8-Manual-Entry.csv) lists the active peak filters. [Model checks](Model-Checks.csv) include 1 Hz sweeps from DC to Nyquist at six rates from 44.1 to 192 kHz. These numbers describe steady-state digital response. They cannot predict actual listening level, automatic compensation, clipping of arbitrary transients or your room response.

Sources include the [T5 measurements](https://www.soundstagenetwork.com/index.php?Itemid=203&catid=263&id=2385%3Abeyerdynamic-t5-3rd-generation-headphones&option=com_content&view=article), [LYD 5 measurements](https://www.spinorama.org/speakers/Dynaudio%20LYD%205/ASR/index_asr.html), [Dynaudio manual](https://dynaudio.com/hubfs/Manuals/dynaudio_manuals_pro_audio_lyd_en.pdf?hsLang=en), [Luxsin FAQ](https://luxsinaudio.com/pages/news?view=luxsin-faq) and [preamp guidance](https://luxsinaudio.com/blogs/luxsin/understanding-pre-amp-logic-in-luxsin-eq-adjustments/).
