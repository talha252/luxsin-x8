# X8 Monitor · Visualizer

Open the gold waves in the top bar. This works even before you connect an X8. **Demo** generates silent sample data so you can explore the controls. Nothing you do on this screen changes playback, volume, PEQ or firmware.

## Which view answers my question?

- **3D spectrum** and **Stereo VU** show simulated data or permitted phone playback. If your source is a TV connected directly to the X8, the phone cannot meter it.
- **EQ curves** shows a calculated response for a local profile or an X8 snapshot. It does not follow temporary edits or confirm an audition.
- For **Original** and **Edited**, use [Edit EQ](../../docs/EQ-Tutorial.md). Compare the same passage at similar perceived loudness and check the selected preset separately.

## Phone audio

1. Start music playing on this phone, then open X8 Monitor.
2. Tap the waves, **Use phone audio** and **Start**. Android asks for audio access and a media projection grant. Android can describe the second permission as sharing the screen. X8 Monitor requests media playback samples only. It never creates a video display, reads the microphone or saves a recording.
3. Check the source badge. **Phone audio** shows permitted playback. **No signal** means the app received silence or stopped receiving fresh frames. A player can block capture. Music playing on another device, even if controlled by this phone, is outside this meter's signal path.
4. Choose **Stop**, **Demo** or back out of the visualizer to end capture. Leaving the app or revoking the Android grant also ends an active session. Start again to obtain a fresh grant.

The app uses [Android playback capture](https://developer.android.com/media/platform/av-capture) on Android 10 and later. The audio permission, a [media projection foreground service](https://developer.android.com/media/grow/media-projection) and a per-session grant are required for this feature. There is no automatic capture at launch. The UI receives only levels, band values, sample rate, channel count and session state. No audio is transmitted to the X8 or a server. The Android foreground notification provides a second stop control when visible.

## Meters on Overview

From Overview, tap the waves labeled **Visualizer** and choose the audio source. Tap **Overview** in the meter panel. The same two meters take the place of the EQ preview. Expand to return to the full display. Stop restores the preset preview. The source badge distinguishes demo data from phone audio. This feature uses the existing capture session and never starts a new one on its own.

Switching tabs, opening the connection sheet or leaving the app ends the pinned session. The lock screen dial does not capture or display playback. The [dashboard tests](../../tests/ui_overview_meters.py) check controls, layout and capture lifetime with a simulated phone source.

## Reading the displays

| Display | What it shows |
| --- | --- |
| 3D spectrum | A log-frequency mesh with 72 points from 30 Hz to 16 kHz. The front line is the latest sample. Earlier samples recede into the distance. Drag to rotate and tilt. The circular arrow resets the view. |
| EQ curves | A 48 kHz filter model without preamp. The front edge is the sum of the filter responses. The deeper layers build up the filters in order from a flat reference. Choose any of the six local profiles. A recently loaded, supported X8 selection is also available as a snapshot. Changing the preview leaves the selected preset on the X8 alone. |
| Stereo VU | Left and right playback levels with an analog-style response. Zero VU corresponds to a −18 dBFS sine. The needles stop at +3 VU. The readouts show the input level in dBFS. |

Expand either panel for a larger view. Android Back first restores both panels. The VU readout precedes any physical X8 gain or downstream speaker response. For an estimate at the listening seat use [Listening level](levels.md).

## Themes and settings

Tap the sliders icon beside the source badge to open **Look**. The graph stays visible while you adjust it. Every option only changes the drawing on this phone. None of them reach the analyzer, playback or the X8.

- **Themes** set a palette and all parameters at once: Classic (the original gold), Ocean, Neon, Ridgeline, Ember, Aurora, Prism, Winamp, X8 analog, X8 LED and X8 hybrid. Changing anything afterwards makes the look custom.
- **Palette** recolors the spectrum, the page background and both VU faces. Gold, Ocean, Synthwave, Ember, Aurora, Ice, Forest, Prism, Winamp and Blue glow are available.
- **Spectrum** · **Mesh** draws the translucent surface. **Ridges** draws opaque ridgelines that hide older rows. **Color by** chooses depth (newest row brightest), frequency (low to high across the row) or level. **Height**, **Floor** (lowest dBFS shown), **History** (12–64 rows), **Smoothing**, **Line width**, **Glow** and **Fill** adjust the shape. **Grid** and **Peak hold** (a dashed line falling at 12 dB per second) are switches.
- **VU meters** · **Meter style** chooses **Needle**, **LED**, **Hybrid** or **Winamp**. **Sensitivity offset** shifts the needle, LED and hybrid readings by ±20 dB in 0.5 dB steps, like the X8's own VU offset. **Use X8 VU offset** follows the connected X8's setting instead and falls back to the slider without a fresh reading. The dBFS readouts never include the offset. **Needle damping** slows the drawn needle from 38 ms to 380 ms. The dBFS readouts always show the analyzer's latest value. **Overload lamp** lights above 0 VU and holds for 0.6 s.
- **X8-style meters** · These follow published descriptions of the X8 front-panel screens. They are not copies of Luxsin's artwork. **Blue glow** gives the needles a backlit blue face. **LED** shows segmented left and right bars from −48 to 0 dBFS. Green turns yellow above −12 and red above −3 (**Bar colors** can use the palette instead), and **Peak hold** keeps the top segment lit for 1 s. **Hybrid** shows a MAX needle for the louder of the two channels beside a panel with the X8's output, dB setting and audio format from its last verified status, plus the meter source. The needle always measures this phone's signal, not the X8 input.
- **Winamp analyzer** · One wide screen replaces both needle faces. The L and R dBFS readouts stay underneath, and it also works pinned to Overview. Bars group the same 72 bands as the 3D spectrum (left and right combined), rise instantly and fall at **Bar fall**. **Peak caps** hold for 0.35 s, then drop at **Peak fall**. **Analyzer mode** follows Winamp: Normal colors by height, Fire puts the hottest color at each bar top, Line colors a whole bar by its height. **Bar colors** uses the original Winamp gradient or the current palette. **Bars** sets 8–40 bars and **Pixel look** draws on a 16-pixel-high grid like the original. **Floor** also applies here.

Pausing the demo holds the display while the X8 status continues to update. Switching audio sources, losing the input stream or stopping capture clears the previous bars, peaks and lamps.

**Reset** returns to Classic. Android Back closes **Look** first. The choice is stored with the app's other display preferences and survives restarts.

## Signal processing and checks

The native worker requests 48 kHz stereo signed 16-bit PCM with media usage. The analyzer runs every 1,920 stereo frames. The FFT uses 4,096 Hann-windowed frames, zero-padded to 8,192 points. It combines left and right spectral powers so opposing signals stay visible. The level calculation uses full-wave rectification and two first-order filters with a combined 99% rise time of approximately 300 ms. The drawing code interpolates needle positions while preserving the measured numerical values.

[Analyzer checks](../tests/com/lab/x8/SpectrumTest.java) cover tone level and location, channel separation, silence and timing. [Browser checks](../../tests/ui_visualizer.py) use a simulated Android source for consent, fresh audio, loss of signal, stop and return. A phone test is still required for the Honor's permission flow, actual player support, frame rate and Bluetooth routing. For a repeatable offline check, start **Demo**, pin the meters, then stop and confirm the preset preview returns without a permission request.
