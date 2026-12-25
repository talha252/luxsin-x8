# X8 Monitor · Luxsin API coverage

[User guide](../../GUIDE.md#x8-controls) · [Transport](transport.md) · [Luxsin API reference](https://am.luxsinaudio.com/ota/202607/x8/4d2ab/README.md) · [Stock controller](https://am.luxsinaudio.com/x8/v2/modern/assets/i-Bfb23Zp7.js)

The reference lists **50 writable setting names** and **57 common status fields**. All have an implementation path in the app. These counts measure coverage of the published tables. The X8 firmware, active output and signal determine which settings are currently usable. Testing used synthetic devices. A real X8 still needs to confirm labels, supported codes, persistence and audible results.

## Where to find each setting

Each row gives the actual wire identifiers. The **Controls** screen reviews one setting at a time. [Overview](transport.md#single-setting-controls) and the [widget](transport.md#home-screen-widget) check six processing switches before acting on a tap. Input switching requires a separate Apply. For the sequence of temporary and persistent EQ operations see the [EQ tutorial](../../docs/EQ-Tutorial.md).

| Screen | Setting names | Behavior |
| --- | --- | --- |
| Overview | `volume` | A gesture sends verified steps. Fixed output blocks dial changes. |
| EQ Studio, Modes and processing controls | `peqSelect`, `peqEnable` | Verify a slot selection separately from enabling PEQ. Check the selected name before switching PEQ on. |
| Controls → Audio | `dsp_enable`, `audio_enable`, `balance` | DSP path, processing switch and left/right balance. |
| Audio → Tone | `color_enable`, `color_bass_gain`, `color_mid_gain`, `color_treble_gain` | Three gains in 0.1 dB units. |
| Audio → Loudness | `loudness_enable`, `loudness_bass_gain`, `loudness_treble_gain`, `loudness_threshold_gain` | The threshold uses the X8’s raw −40 to 0 scale. |
| Audio → Stereo | `width_enable`, `width_value`, `crossfeed_enable`, `crossfeed_value` | Width 0–100. Crossfeed uses the three documented headphone presets. |
| Presets, Audio → Effect | `effect_enable`, `effect_value` | Sixteen sound styles from the X8 firmware. Scene has no documented write. |
| Controls → Input | `input`, `bt_next`, `bt_play` | Select one of the six named inputs. Bluetooth transport requires the active connected source. |
| Controls → Display | `screenLight`, `buttonLight`, `knob_breathlight`, `language`, `screenOff`, `autoHome`, `sleep` | The language setting affects the X8 display. |
| Display → RGB | `led_enable`, `led_red`, `led_green`, `led_blue` | Preview the color and apply one channel at a time. |
| Display → VU | `vu`, `vuSensor` | Styles are bounded by the reported count. Offset steps are 0.5 dB. |
| Advanced → DAC and dial | `pcm`, `dreMode`, `soundStep` | Six PCM filters, dynamic range and the X8’s physical dial step. |
| Advanced → Output and gain | `output`, `dacGain`, `dacImpedance`, `dacVolumeDirect`, `xlr` | A second confirmation is required. Fixed output bypasses the volume control. |
| Advanced → Digital inputs | `uac_ver`, `hdmiType`, `hdmimutepolar` | Review USB audio class, I²S wiring and mute polarity. A source may disconnect. |
| Advanced → Power and startup | `bootSound`, `buttonShort`, `power` | Extra confirmation. Power turns the X8 off. Unknown button functions remain numeric. |

## What the phone reads

- The normal state projection covers **53 fields**. These include the 45 settings with a corresponding common status field, model, firmware ID, audio format, counter, VU count, scene flag and value, and Bluetooth playback state. Overview → Processing details shares its readings with Activity → Audio.
- The three strings `bt_srcname`, `bt_title` and `bt_artist` are requested for display only after a tap in Input. Only a matching Bluetooth session can show them. Leaving that view, a pause or a changed counter clears them. They stay outside reports and saved preferences.
- The remaining field, `mac`, is handled by Android for matching the saved unit. The app keeps the digest private. A matching ID is a continuity check. The HTTP API has no cryptographic authentication.
- Optional firmware data appears only when supplied. This includes startup and short-press settings, custom crossfeed and hearing indicators from version ID 30, and headphone level protection indicators from ID 31. A numeric profile index is sufficient. The app discards hearing profile arrays.

## Endpoints and constraints

| Request | Use in X8 Monitor |
| --- | --- |
| `GET /dev/info.cgi?action=syncData` | Status, connection verification, control preflights and optional Bluetooth details. |
| `GET /dev/info.cgi?action=syncPeq` | Saved presets, slot identity, comparison, export and recovery. |
| `GET /dev/info.cgi?action=sync` | Combined state and bank for live EQ transactions. |
| `GET /dev/info.cgi?action=getId` | Activity → Device → Tools compares the identifier with a fresh status response. |
| `GET /dev/info.cgi?action=setting` | The 50 parameters above. Fixed names and checked numeric ranges. |
| `POST /dev/info.cgi` | `peqApply` for temporary listening or restore, `peqChange` for a new preset, and dedicated rename, reorder and removal commands. See [transaction checks](transport.md#live-eq). |
| `GET /msgCount` | Lightweight monitoring and diagnostic readback. |
| `GET /msgAdd` | A separate reviewed test sends one notification. It can refresh other controllers. No automatic invocation. |
| `GET /` | Opens the existing X8 web entry in the browser. The vendor also documents `/luxsin.com` as an alias. |
| `GET /public/<filename>` | One known file up to 8 MiB, saved through the local Android picker. No directory traversal, listing, rendering or execution. |

**Verification limits.** A completed request for Bluetooth playback, power off or a write-only startup setting can receive an acknowledgment without a value to compare. The app reports it as sent. A lost acknowledgment stays unconfirmed. Check the device before trying again. For controls with readable state, the app requires a matching readback. HTTP commands are separate requests, so another controller can still change state between checks.

The firmware reference cautions against unsupported values. The app offers inputs 0–5, keeps button function codes and gain code 3 numeric, and preserves the device-specific boot volume range. DAC filters, DSP, gain and routing options have separate guards. The app keeps its existing variable XLR or headphone requirements for most audio edits.

Both fixed XLR settings, 0 dB and −12 dB, block the live editor’s device changes.

**Edit EQ** accepts up to ten peak, low-shelf or high-shelf bands in a manual draft. Shelf Q is limited to 0.10–0.71. The [editor limits](transport.md#live-eq) also constrain precision, preamp and headroom. A readable preset can have filters outside those limits. **Edit a manual copy** is offered for compatible automatic-preamp curves. A successful temporary preview checks the saved bank but cannot verify the sound. [Apply](transport.md#applying-a-draft-on-the-x8) can check the saved filters, preamp and selection independently.

## How to check coverage

Run `python3 android/tests/test_api_coverage.py` from the repository root. The [registry test](../tests/test_api_coverage.py) compares native and interface ranges, groups, extra confirmation flags and status names. With a downloaded copy of Luxsin’s Markdown as the `--api` argument, it also compares both source tables. The reference checked for this release has SHA-256 `a2af21fa63077cb050b159b03660d76550ce0814342123b06533c73dc920a7af`.

[Native controls](../tests/com/lab/x8/ControlTest.java) · [Status and privacy](../tests/com/lab/x8/StatusFieldsTest.java) · [Device tools](../tests/com/lab/x8/DeviceToolTest.java) · [Overview](../../tests/ui_processing.py) · [Advanced interactions](../../tests/ui_advanced.py) · [Tool interactions](../../tests/ui_device_tools.py)
