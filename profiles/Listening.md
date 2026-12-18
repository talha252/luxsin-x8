# Speech, Stadium and Music

[LYD 5 over XLR](#lyd-5-over-xlr) · [T5 3rd generation](#t5-3rd-generation) · [How to listen](#how-to-listen)

Open [Overview → Modes](../GUIDE.md#listening-modes) with headphones or variable XLR selected. **Switch** selects a saved match. For a missing mode, tap **Apply on X8**, review the current and proposed presets, then tap **Create & apply**. The app saves a new preset and verifies the selection through the X8 API. If PEQ is off, enable it separately.

For a different strength, open **AI EQ → LYD 5** or **T5**, then choose a preset. **Start here** marks the suggested strength. For everyday listening on the LYD 5, start with **Music · Gentle**. If bass still covers the words, audition Standard in **Live A/B**.

| Listen to | Preset | LYD 5 over XLR | T5 3rd generation |
| --- | --- | --- | --- |
| Music and vocals | Music | Gentle · −2 dB | Gentle · −3 dB |
| YouTube narration, interviews | Speech | Standard · −2 dB | Standard · −5 dB |
| Football with more crowd energy | Stadium | Standard · −4 dB | Gentle · −3 dB |

**Details** shows the listening tip, manual preamp and filters. Changing strength can also change the preamp. [Apply on X8](../GUIDE.md#listening-presets) includes that preamp and reuses a matching saved curve when available. **Save on phone** stores a local version. **Custom EQ** returns to the previous request.

The recipes and collapsed Batch Edit blocks below are optional references. Batch Edit replaces the selected slot in Luxsin’s editor. Use a new blank slot for any manual transfer and leave automatic preamp off.

## LYD 5 over XLR

These are starting points for your stereo pair. They include no room correction. Keep the rear switches unchanged while comparing.

| Preset | Manual preamp | Active peaks in Hz, dB and Q |
| --- | ---: | --- |
| Speech | -2 dB | 160 / -1.5 / 0.9 · 320 / -1.3 / 1 · 2,200 / +1 / 1 |
| Stadium | -4 dB | 105 / +1 / 1.15 · 280 / +1 / 0.85 · 10,500 / +1 / 0.85 |
| Music | -2 dB | 160 / -0.8 / 0.9 · 2,200 / +0.6 / 1 |

### LYD 5 · Speech

YouTube, interviews and podcasts

```text
X8EQ1 lyd5 2 bass_down warmth_down vocal_up
```

<details>
<summary>Luxsin Batch Edit</summary>

```text
Preamp:-2dB
Filter 1: ON PEAK Fc 160 Hz Gain -1.5 dB Q 0.9
Filter 2: ON PEAK Fc 320 Hz Gain -1.3 dB Q 1
Filter 3: ON PEAK Fc 2200 Hz Gain 1 dB Q 1
Filter 4: ON PEAK Fc 31 Hz Gain 0 dB Q 1
Filter 5: ON PEAK Fc 63 Hz Gain 0 dB Q 1
Filter 6: ON PEAK Fc 125 Hz Gain 0 dB Q 1
Filter 7: ON PEAK Fc 250 Hz Gain 0 dB Q 1
Filter 8: ON PEAK Fc 500 Hz Gain 0 dB Q 1
Filter 9: ON PEAK Fc 1000 Hz Gain 0 dB Q 1
Filter 10: ON PEAK Fc 2000 Hz Gain 0 dB Q 1
```

</details>

### LYD 5 · Stadium

Football with crowd energy

```text
X8EQ1 lyd5 2 punch_up warmth_up treble_up
```

<details>
<summary>Luxsin Batch Edit</summary>

```text
Preamp:-4dB
Filter 1: ON PEAK Fc 105 Hz Gain 1 dB Q 1.15
Filter 2: ON PEAK Fc 280 Hz Gain 1 dB Q 0.85
Filter 3: ON PEAK Fc 10500 Hz Gain 1 dB Q 0.85
Filter 4: ON PEAK Fc 31 Hz Gain 0 dB Q 1
Filter 5: ON PEAK Fc 63 Hz Gain 0 dB Q 1
Filter 6: ON PEAK Fc 125 Hz Gain 0 dB Q 1
Filter 7: ON PEAK Fc 250 Hz Gain 0 dB Q 1
Filter 8: ON PEAK Fc 500 Hz Gain 0 dB Q 1
Filter 9: ON PEAK Fc 1000 Hz Gain 0 dB Q 1
Filter 10: ON PEAK Fc 2000 Hz Gain 0 dB Q 1
```

</details>

### LYD 5 · Music

Everyday music with clear vocals

```text
X8EQ1 lyd5 1 bass_down vocal_up
```

<details>
<summary>Luxsin Batch Edit</summary>

```text
Preamp:-2dB
Filter 1: ON PEAK Fc 160 Hz Gain -0.8 dB Q 0.9
Filter 2: ON PEAK Fc 2200 Hz Gain 0.6 dB Q 1
Filter 3: ON PEAK Fc 31 Hz Gain 0 dB Q 1
Filter 4: ON PEAK Fc 63 Hz Gain 0 dB Q 1
Filter 5: ON PEAK Fc 125 Hz Gain 0 dB Q 1
Filter 6: ON PEAK Fc 250 Hz Gain 0 dB Q 1
Filter 7: ON PEAK Fc 500 Hz Gain 0 dB Q 1
Filter 8: ON PEAK Fc 1000 Hz Gain 0 dB Q 1
Filter 9: ON PEAK Fc 2000 Hz Gain 0 dB Q 1
Filter 10: ON PEAK Fc 4000 Hz Gain 0 dB Q 1
```

</details>

## T5 3rd generation

These use different filters for the headphones. Stadium is gentler here and leaves the bass drum region alone.

| Preset | Manual preamp | Active peaks in Hz, dB and Q |
| --- | ---: | --- |
| Speech | -5 dB | 150 / -4 / 0.8 · 850 / -1 / 1.1 · 2,400 / +3.5 / 1 · 6,700 / -2.5 / 2 |
| Stadium | -3 dB | 310 / +0.8 / 0.85 · 10,500 / +0.8 / 0.85 |
| Music | -3 dB | 150 / -2.2 / 0.8 · 850 / -0.6 / 1.1 · 2,400 / +1.9 / 1 |

### T5 · Speech

YouTube, interviews and podcasts

```text
X8EQ1 t5 2 bass_down vocal_up sibilance_down
```

<details>
<summary>Luxsin Batch Edit</summary>

```text
Preamp:-5dB
Filter 1: ON PEAK Fc 150 Hz Gain -4 dB Q 0.8
Filter 2: ON PEAK Fc 850 Hz Gain -1 dB Q 1.1
Filter 3: ON PEAK Fc 2400 Hz Gain 3.5 dB Q 1
Filter 4: ON PEAK Fc 6700 Hz Gain -2.5 dB Q 2
Filter 5: ON PEAK Fc 31 Hz Gain 0 dB Q 1
Filter 6: ON PEAK Fc 63 Hz Gain 0 dB Q 1
Filter 7: ON PEAK Fc 125 Hz Gain 0 dB Q 1
Filter 8: ON PEAK Fc 250 Hz Gain 0 dB Q 1
Filter 9: ON PEAK Fc 500 Hz Gain 0 dB Q 1
Filter 10: ON PEAK Fc 1000 Hz Gain 0 dB Q 1
```

</details>

### T5 · Stadium

Football with crowd energy

```text
X8EQ1 t5 1 warmth_up treble_up
```

<details>
<summary>Luxsin Batch Edit</summary>

```text
Preamp:-3dB
Filter 1: ON PEAK Fc 310 Hz Gain 0.8 dB Q 0.85
Filter 2: ON PEAK Fc 10500 Hz Gain 0.8 dB Q 0.85
Filter 3: ON PEAK Fc 31 Hz Gain 0 dB Q 1
Filter 4: ON PEAK Fc 63 Hz Gain 0 dB Q 1
Filter 5: ON PEAK Fc 125 Hz Gain 0 dB Q 1
Filter 6: ON PEAK Fc 250 Hz Gain 0 dB Q 1
Filter 7: ON PEAK Fc 500 Hz Gain 0 dB Q 1
Filter 8: ON PEAK Fc 1000 Hz Gain 0 dB Q 1
Filter 9: ON PEAK Fc 2000 Hz Gain 0 dB Q 1
Filter 10: ON PEAK Fc 4000 Hz Gain 0 dB Q 1
```

</details>

### T5 · Music

Everyday music with clear vocals

```text
X8EQ1 t5 1 bass_down vocal_up
```

<details>
<summary>Luxsin Batch Edit</summary>

```text
Preamp:-3dB
Filter 1: ON PEAK Fc 150 Hz Gain -2.2 dB Q 0.8
Filter 2: ON PEAK Fc 850 Hz Gain -0.6 dB Q 1.1
Filter 3: ON PEAK Fc 2400 Hz Gain 1.9 dB Q 1
Filter 4: ON PEAK Fc 31 Hz Gain 0 dB Q 1
Filter 5: ON PEAK Fc 63 Hz Gain 0 dB Q 1
Filter 6: ON PEAK Fc 125 Hz Gain 0 dB Q 1
Filter 7: ON PEAK Fc 250 Hz Gain 0 dB Q 1
Filter 8: ON PEAK Fc 500 Hz Gain 0 dB Q 1
Filter 9: ON PEAK Fc 1000 Hz Gain 0 dB Q 1
Filter 10: ON PEAK Fc 2000 Hz Gain 0 dB Q 1
```

</details>

## How to listen

Compare the same short passage at similar perceived loudness. Different preamp trims can make one setting sound quieter. Apply only one preset at a time.

- **Speech** reduces the bass that competes with narration. Try a close-miked YouTube presenter. If the voice loses body, try Gentle.
- **Stadium** adds body to chanting and brightness to clapping. The LYD 5 also gets a small lift for drums. Compare a chant before a corner and the whistle after a foul. If whistles get sharp, try Gentle. EQ changes the whole broadcast and cannot separate a crowd from a commentator.
- **Music** keeps more warmth than Speech and gives the lead vocal a small lift. Compare a chorus with bass and vocals playing together.

The graph shows the filter shape. The margin includes the manual preamp. Neither measures your room or listening volume. These six recipes were checked against the app model at 44.1, 48, 88.2, 96, 176.4 and 192 kHz. Saving them on stock firmware 1.0.31.0 still needs a device test.
