# Listening level

The large number on the dial is the X8 volume setting. Look for **≈** and **dB SPL** on the second line for a calculated speaker level. At the former 68% setting the X8 reads **−32 dB**. With the defaults below that works out to about **54 dB SPL** at the seat. Actual level depends on the recording, equipment and room.

| Reported output | Automatic display |
| --- | --- |
| Variable XLR | LYD 5. Overview and the widget apply the speaker model to the reported X8 setting. A matching linked estimate takes priority in Overview. |
| Headphones | T5 and the gain setting when reported. For a per-ear estimate, open **Listening level → T5** and enter known average power or RMS voltage for one channel. |
| RCA | No automatic speaker or headphone estimate. Select RCA in the LYD 5 calculator for manual use. |
| XLR + RCA | The dial shows X8. The app does not assume which transducers are connected. |

On the widget, **Locked** refers to the phone's lock screen. A stale reading shows **Last known**. Open the dial from the widget and wait for a fresh reading to start turning.

Open **Listening level** on the dashboard or **Soundware → LYD 5 → Listening level** to check the assumptions. The phone chooses a profile from the reported output. It cannot identify the connected equipment or read the switches on your speakers. This feature never changes the X8 output, volume, gain or EQ. Neither silence, mute nor the level reaching your ears can be inferred from the dial. These estimates cannot establish hearing safety or noise dose.

## Reading the dial while editing EQ

A **−32 dB** dial setting, **−2 dB** preset preamp and **−6 dB** rear switch describe three different controls. Keep the physical switches and X8 volume stable while comparing. The [EQ editor](../../docs/EQ-Tutorial.md) plots filter gain before preamp. Its peak readout includes preamp. A frequency-specific boost or cut will affect each recording differently.

With a temporary preview flagged, the live XLR dial in X8 dB mode shows **Preview** in place of the seat estimate. The widget has its own last reading and model. Neither the widget nor a [phone playback meter](visualizer.md) can confirm the sound currently coming from the X8. With T5, the automatic caption describes amplifier gain. Use the manual calculator only with known electrical input.

## Changes to processing

A linked measurement depends on the input, output, gain, audio format and processing. Checks include bass, mid and treble, loudness gains and threshold, and the scene value when available. With PEQ enabled the app needs a fresh read of the selected bank, including the filters, preamp and Auto setting. This helps catch edits within a preset slot. **Load curve** and **Check EQ** request the same read.

When the setup no longer matches, the app stops using the measurement. Open **Units** to check whether the result comes from a seat reference, a file average or an assumed music level. A saved reading can return once fresh data matches again. While the reading is unavailable, the dial can still show the [speaker model](#getting-an-estimate). A model estimate uses the assumed music level and cannot account for the actual effect of a processing change.

## Link a measured LYD 5 level

1. Use variable XLR with passthrough off. Open **Overview → Units → Check X8 display**. Choose **Yes, follow** only if the value matches the X8 front panel.
2. In **Listening level → LYD 5 → At seat**, check the distance to one speaker and the sensitivity shared by both monitors. **Unsure** prevents linking. If requested, tap **Check EQ** and wait for the read.
3. Play a repeatable passage at your usual setting. Enter the SPL meter reading while the X8 still shows that setting. Tick **Remember on this phone** before tapping **Use reading** to keep the reference for this setup. Leave it unchecked for this session only.
4. Keep **At seat** selected and choose **Done**. If you measured 65 dB SPL at −30 dB on the X8, the same passage at −32 dB gives an estimate of 63 dB SPL. The measurement already accounts for distance and speaker sensitivity.

When there is no manual link, the app checks the saved setup against fresh X8 readings before reusing it. With PEQ enabled, it requests the EQ bank if needed. **Clear reading** removes the active reading and its saved copy, if any. Clearing a temporary reading preserves an older saved reference. Choose **Forget saved reading** to delete that reference. The widget continues to use the speaker model.

Check the physical switches, seat, music passage and source volume yourself. The X8 cannot detect changes to these conditions. Take a new reading after a change. Without a link, **At seat** remains a manual calculator. Phone playback meters and file analysis cannot measure the sound at the seat.

## Getting an estimate

1. For the automatic model, confirm that the X8 is on variable XLR with passthrough off. Open **Listening level → LYD 5 → Settings**. For a manual comparison, select the output and enter the dB value shown on the X8. The field already supplies the minus sign.
2. Check the defaults of **3.5 m** to one speaker and **−6 dB** sensitivity on both monitors. **Unsure** shows the spread across switch positions in the calculator and prevents an automatic estimate. The spread describes the switch choices only.
3. Under **Source & output**, check the **4.2 V** XLR reference and enter any extra attenuation. The initial **−18 dB** music level is an assumption. Choose **Analyze file** to check a local recording. Player volume, normalization and DSP can all change the level during playback.
4. Tap **Done** with the matching variable XLR output active to keep the model settings on this phone. During file analysis only the distance and sensitivity are saved. The [widget](../../GUIDE.md#home-screen-widget) uses these assumptions on its next reading. A manual calculation or linked seat reference in Overview can differ.
5. For a known music RMS level in millivolts per speaker, select **Voltage**. To follow a meter reading use [At seat](#link-a-measured-lyd-5-level). Neither option requires a calibration tone.

For a useful room reference, use a calibrated sound level meter at ear height in the listening position. Record the unweighted equivalent level over a repeatable passage of music at your usual level. Keep the same passage, time interval, source volume, X8 output mode, DSP, speaker switches, placement and seat for comparisons. Substantial background noise or limiting reduces accuracy. Re-measure after changes. At 3–4 m a room measurement can differ substantially from the direct-sound calculation.

## Electrical and acoustic model

The X8 nominal [published output levels](https://luxsinaudio.com/products/x8) are 4.2 Vrms for XLR and 2.1 Vrms for RCA. The calculation treats these as full-scale sine references at 0 dB for illustration. A particular pre-out configuration and load may differ. Use an independently known reference when available.

- Per-channel volts RMS = reference volts × 10^((display dB + music dB + extra trim dB) / 20).
- Pair SPL at distance r in metres = 85 + 20 log10(volts / 0.100) + sensitivity dB + 10 log10(2) − 20 log10(r).
- Seat estimate = measured SPL + current display dB − reference display dB. Distance and stereo corrections are already part of the measurement.
- [Beyerdynamic T5 3rd generation](https://global.beyerdynamic.com/p/t5) per-ear estimate = 100 + 10 log10(mW). At nominal 32 Ω, power in mW = (mV RMS)² / 32000. Use a known average for one channel. Headphone fit, frequency response and impedance affect the result. The app limits this model to 100 mW and does not derive power from the amplifier's maximum rating.

The [LYD 5 data sheet, page 2](https://dynaudio.com/hubfs/Datasheet/spec_for_lyd5_2017_pdf.pdf?hsLang=en) gives 85 dB SPL at 1 m in free field for 100 mV at the 0 dB switch and 106 dB maximum for the pair at 1 m. The model assumes equally distant, equal-power, uncorrelated speakers and matching switches. It excludes wall gain, reverberation, bass extension, spectrum weighting and stereo correlation. It declines to extrapolate at the published pair maximum or the [input limits by sensitivity](https://dynaudio.com/faq/lyd-how-to-set-the-sensitivity-switch). A separate warning compares the full-scale sine reference after attenuation with those limits. It does not predict the true peaks of a processed track.

### Example for a 3.5 m seat

With a 4.2 V XLR reference, music at −18 dB relative to a full-scale sine and no extra attenuation, the direct-sound estimates for a pair are as follows. These values illustrate the model and are not volume recommendations.

| X8 display | −6 dB switch | 0 dB switch | +6 dB switch |
| --- | --- | --- | --- |
| −35 dB | 51 dB SPL | 57 dB SPL | 63 dB SPL |
| −32 dB | 54 dB SPL | 60 dB SPL | 66 dB SPL |
| −30 dB | 56 dB SPL | 62 dB SPL | 68 dB SPL |
| −25 dB | 61 dB SPL | 67 dB SPL | 73 dB SPL |

## Following the volume setting

The X8 reports an index from 0 to 200. The status response has no calibrated signal RMS or acoustic reading. [Luxsin’s X8 web controller](https://am.luxsinaudio.com/x8/v2/modern/assets/i-Bfb23Zp7.js) formats the display as `index / 2 − 100` dB, consistent with the [community X8 schema](https://github.com/allen2fuc/luxsin-mcp/blob/0d7676e3cb1b1f501d4cb888c842adeb3e768759/luxsin-common/static/schemas/Luxsin-X8.json#L59-L64). At index 136, this gives −32 dB. The model above uses 4.2 × 10^((−32 − 18) / 20) V, about 13.3 mV RMS per speaker. Index zero shows **Minimum** with a dash. Fixed speaker passthrough shows **Fixed**. Neither provides an acoustic estimate.

For a fresh nonzero XLR or RCA setting with explicit passthrough off, **Units → Check X8 display** offers a quick comparison. Tap **Yes, follow** only if the X8 displays exactly that value. The display check itself saves no calibration points. Only an explicit [saved seat reading](#link-a-measured-lyd-5-level) retains a measured reference. If you notice a difference, clear the link and use the two-reading method.

For two readings, enter the displayed dB and tap **Follow the X8 volume → Match this level**. Repeat at a different ordinary setting when convenient. The matching process never changes the volume. Only increasing pairs at nonzero indices are accepted. Linear interpolation between these points is an assumption. The music level remains fixed until updated manually.

A stale reading, pause, different route or other mismatch in tracked settings, or an index outside the bracket in two-reading mode hides the linked result. Match again when changing the playback chain. **Clear** discards the points. Reconnecting ends the session link. A remembered seat reading and a saved two-point setup have separate reuse rules.

## Dial display and reuse

[Overview → Units](../../GUIDE.md#dial-units) defaults to **X8 dB**. The switch to the dB default in v0.23.3 introduced a separate preference. Choose **Percentage** or **X8 index** to save another display mode for Overview. The widget and lock screen use X8 dB. The lock screen omits acoustic estimates.

**Mark usual** saves a reference on the phone for the paired X8, firmware, input, output, gain and direct mode. A mint tick marks it. The comparison in Units shows **Softer**, **Usual** or **Louder** relative to the mark. Without a mark, **Start** is the first confirmed setting on that route. The volume commands still use the full 0–200 scale.

### Advanced two-point setup

For a two-reading match, **Save speaker setup** is optional in Settings mode. It saves a single pair of matched levels with the reported route and processing values, distance, sensitivity, voltage reference, trim and assumed music setting in private Android preferences. It excludes file analyses, microphone data, seat measurements, EQ exports and credentials. Switching to another X8 clears the profile. A new IP for the same recognized device keeps it. **Forget saved setup** removes the saved copy. Use **Clear** under the link icon to remove the active pair.

**Same setup · Reuse** appears on a new matching connection. Confirm the physical switches and playback conditions before reusing the profile. The X8 cannot identify the attached speakers or validate their settings. Never infer listening safety from these estimates.

[Route and dB tests](../../tests/ui_db.py), [seat memory checks](../../tests/check_seat_memory.mjs), [gesture tests](../../tests/ui_dial.py) and [display tests](../../tests/ui_units.py) exercise simulated readback, interruption, limits, preference storage and the estimator. Actual device latency, speaker response and room effects require measurements.

## File handling and verification

Android grants access to one selected audio document. The local reader averages up to the first 30 seconds of decoded samples, including any introductory silence. For samples normalized to unit peak, the displayed music RMS in dB is 10 log10(2 × mean(sample²)). This makes a full-scale sine read 0 dB. Stereo channels contribute power independently. This value differs from LUFS and from RMS referenced to a peak of one. Streaming audio, playback normalization, EQ and the X8's analog gain are outside the file. A silent file yields no finite reading.

The reader accepts a bounded seekable file up to 512 MiB and mono or stereo 8–192 kHz audio that Android can return as 16-bit or floating-point PCM. This file reader requires no audio capture or broad storage permission. Only the optional [Visualizer](visualizer.md) requests permission for phone playback. No names, samples or URIs go to JavaScript or the X8. The host tests check generated PCM and the model. Offline browser tests simulate the native callback and X8 in English and Turkish. Actual Android picker and codec compatibility, X8 volume behavior and acoustic accuracy require device tests.
