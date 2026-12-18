# Listening level

Open **Soundware → LYD 5 → Listening level** or tap **Listening level** on the dashboard. All computations run on the phone. The estimator has no X8 write path. It cannot detect silence in the current stream, mute, analog switch positions, the acoustic level at the seat or the sound reaching an ear. No estimate here establishes hearing safety or noise dose.

## Changes to processing

While following the X8, the app compares the reported signal path and processing against the linked setup. From v0.19.0 this includes bass, mid and treble tone gains, loudness gains and threshold, and the scene value when provided. A changed setup suspends the linked estimate. Check the settings, clear the link and match the display again if needed. A saved setup from before those extra fields were available may need a fresh match.

Edits within a single preset slot can be recognized after the app has seen a reference bank for that setup and then reads the bank again. **Load curve** requests a read. The reference stays in memory and uses filters, preamp and Auto. The app cannot detect a physical speaker switch or a change of listening position on its own.

## Link a measured LYD 5 level

1. On the X8, check that you are using the intended variable speaker output with passthrough off. In **Overview → Units**, match the X8 display using the scale check or two readings below. Open **Listening level → LYD 5 → At seat**.
2. Enter the distance from your listening position to one speaker. Select the actual sensitivity setting shared by both monitors. **Unsure** keeps the linked measurement unavailable. Tap **Check EQ** if shown. This uses the same read as **Load curve**.
3. Play a repeatable passage at your usual level. Enter the SPL reading from your meter and tap **Use reading** while the displayed X8 level still matches. The app records the linked X8 dB value for this session. It leaves the X8 settings alone.
4. Keep **At seat** selected and choose **Done**. In Auto mode the dial estimates the level for that same passage. For example, a measured 65 dB SPL at −30 dB on the X8 gives an estimated 63 dB SPL at −32 dB. Distance and sensitivity identify the setup. The calculation already includes their effects through your measurement.

When PEQ is enabled, the linked measurement requires a current, matching preset bank. During a refresh the estimate may briefly disappear. Use **Check EQ** if needed. A detected change to position, sensitivity, input, output, processing, format, selected filters or preamp clears the measurement, even if you subsequently restore the previous setting. Match the X8 again if prompted and take a fresh reading.

**Clear reading** removes the reference. It also clears on disconnect or when you clear the volume link. The measured level stays out of saved speaker profiles and exports. The T5 calculator, file analysis and phone playback meters cannot supply a seat measurement. Without a link, **At seat** remains a manual calculator and never supplies dial readings.

## Getting an estimate

1. Keep the X8 at the current listening level. Choose **XLR** for balanced line outputs. Confirm that the X8 is controlling volume and passthrough is off. Use the **dB value** on the X8, with the minus sign already supplied in the entry field. A unitless volume index is insufficient.
2. Enter the distance from a speaker to the listening position. The default of 3.5 m is the midpoint of 3–4 m. Choose the actual sensitivity on both monitors. **Unsure** shows the spread across switch positions, without assuming one of them. This spread is not a statistical error bound.
3. The initial −18 dB music setting is an example. To replace it, choose **Analyze file** for the same local recording. Under **Source & output**, enter any known extra attenuation and check the reference voltage. The X8 pre-out mode, player volume, normalization, EQ and additional DSP can all affect playback.
4. **Voltage** accepts known music RMS in millivolts per speaker. **At seat** uses a measured SPL and the matching X8 dB setting instead. Neither option requires playing a calibration tone.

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
| −30 dB | 56 dB SPL | 62 dB SPL | 68 dB SPL |
| −25 dB | 61 dB SPL | 67 dB SPL | 73 dB SPL |

## Following the volume setting

The X8 reports an index from 0 to 200. The status response has no calibrated signal RMS or acoustic reading. [Luxsin’s X8 web controller](https://am.luxsinaudio.com/x8/v2/modern/assets/i-Bfb23Zp7.js) formats the display as `index / 2 − 100` dB, consistent with the [community X8 schema](https://github.com/allen2fuc/luxsin-mcp/blob/0d7676e3cb1b1f501d4cb888c842adeb3e768759/luxsin-common/static/schemas/Luxsin-X8.json#L59-L64). Check the displayed value against your unit. Acoustic level requires a separate measurement or model.

For a fresh nonzero XLR or RCA setting with explicit passthrough off, **Units → Check X8 display** offers a quick comparison. Tap **Yes, follow** only if the X8 displays exactly that value. This session-only option saves no calibration points. If you notice a difference, clear the link and use the two-reading method.

For two readings, enter the displayed dB and tap **Follow the X8 volume → Match this level**. Repeat at a different ordinary setting when convenient. The matching process never changes the volume. Only increasing pairs at nonzero indices are accepted. Linear interpolation between these points is an assumption. The music level remains fixed until updated manually.

A stale reading, pause, different route or other mismatch in tracked settings, or an index outside the bracket in two-reading mode hides the linked result. Match again when changing the playback chain. **Clear** discards the points. Reconnecting drops the active mapping. Manual entries stay in page memory unless you choose the save action below.

## Dial display and reuse

[Overview → Units](../../GUIDE.md#dial-units) sets the dial presentation without accessing the audio controls. Auto starts with the first confirmed setting for this route. **Mark usual** stores a reference on this phone for the saved X8, firmware, input, output, gain and direct mode. A mint tick marks it. The comparison shows **Softer**, **Usual** or **Louder** relative to that setting. A valid linked LYD 5 estimate takes precedence on Overview. Percentage and index remain optional. The estimate uses fixed music assumptions between changes. Numeric precision helps show small steps and does not imply acoustic accuracy. The T5 calculator and manual voltage mode never drive the knob. Stale, missing, mismatched and out-of-range readings hide SPL. The raw slider coordinate stays in the X8 scale for every mode.

**Save speaker setup** is optional in Settings mode. It saves a single pair of matched levels with the reported route and processing values, distance, sensitivity, voltage reference, trim and assumed music setting in private Android preferences. It excludes file analyses, microphone data, seat measurements, EQ exports and credentials. Switching to another X8 clears the profile. A new IP for the same recognized device keeps it. **Forget saved setup** removes the saved copy. Use **Clear** under the link icon to remove the active pair.

**Same setup · Reuse** appears on a new matching connection. Confirm the physical switches and playback conditions before reusing the profile. The X8 cannot identify the attached speakers or validate their settings. Never infer listening safety from these estimates.

[Gesture tests](../../tests/ui_dial.py) and [display tests](../../tests/ui_units.py) exercise simulated readback, interruption, limits, preference storage and the estimator. Actual device latency, speaker response and room effects require measurements.

## File handling and verification

Android grants access to one selected audio document. The local reader averages up to the first 30 seconds of decoded samples, including any introductory silence. For samples normalized to unit peak, the displayed music RMS in dB is 10 log10(2 × mean(sample²)). This makes a full-scale sine read 0 dB. Stereo channels contribute power independently. This value differs from LUFS and from RMS referenced to a peak of one. Streaming audio, playback normalization, EQ and the X8's analog gain are outside the file. A silent file yields no finite reading.

The reader accepts a bounded seekable file up to 512 MiB and mono or stereo 8–192 kHz audio that Android can return as 16-bit or floating-point PCM. This file reader requires no audio capture or broad storage permission. Only the optional [Visualizer](visualizer.md) requests permission for phone playback. No names, samples or URIs go to JavaScript or the X8. The host tests check generated PCM and the model. Offline browser tests simulate the native callback and X8 in English and Turkish. Actual Android picker and codec compatibility, X8 volume behavior and acoustic accuracy require device tests.
