# AI EQ recommendations

In **AI EQ**, design a curve from a [listening request](../../docs/intent-model.md) or import an X8EQ1 recipe. For **Speech**, **Stadium** or **Music**, open **Details**. The suggestion below the strength buttons reflects preferences saved on this phone for the chosen model.

- **Preview** changes the strength of the local AI EQ recipe. **Save on phone** stores a new version of that recipe.
- **Edit EQ** opens a separate copy for manual changes. Follow the [EQ tutorial](../../docs/EQ-Tutorial.md) to hear **Original** and **Edited** on a connected X8. These buttons send temporary curves and record no preferences. Manual changes in this editor do not update the AI EQ recipe.
- **Apply on X8** opens a review. A confirmed change can reuse a matching slot or create and select a new one. The recommendation alone sends no commands.

## Teach the app a preference

1. Save a Gentle version and a Standard version of the same request on the same model.
2. Use **A/B listening** on the suggestion card or open **EQ library → A/B**. Choose the two saved names and compare the corresponding presets manually on the X8. Use the same passage at a similar level.
3. Record your choice and return to the preview. The suggestion reports the number of matching comparisons and how often the suggested strength won.

The separate **Live A/B** tool can also record votes. The app uses the last 32 results for this model. Each decisive comparison of different strengths with the same goals adds one point to the winner and subtracts one from the other strength. A unique positive leader wins. Otherwise a custom design starts with Gentle and a listening preset keeps its original recommendation. The preview keeps your current choice until you tap a strength or **Preview**.

The [local library](library.md) stores A/B labels. Matching requires the full saved version number and title. Manual labels are indistinguishable from matching saved labels. Renaming or deleting a version can remove its matches. Tied votes, unrelated goals and unrecognized labels are ignored. The built-in Vocal and Bass trim profiles match Standard for their respective goals. Balanced counts as an approximation of Gentle for less bass and clearer vocals. The app identifies that approximation in the suggestion.

## Read the comparison

For a fresh X8 selection on the matching output, three values show draft gain minus selected filter gain at 120 Hz, 2.2 kHz for LYD 5 or 2.4 kHz for T5, and 8 kHz. Positive values mean the draft applies more gain at that frequency. Both filter curves use a 48 kHz model with preamps excluded. The numbers describe selected settings even if PEQ is off. They cannot establish audible output, room response or SPL.

The editor may use the reported PCM rate for its plots, so high-frequency values can differ slightly from this fixed 48 kHz comparison.

The comparison requires matching selection, PEQ switch and counter readings. The last connection check expires after 4.5 seconds. Status and the preset bank expire after 30 seconds. A pause, lost connection, inconsistent readings, unsupported filter or changed output removes the figures. Use **Compare with X8** to inspect the full curves and preamps.

The preview preamp adds up all positive peak gains, rounds the total up to a whole dB and adds 1 dB of attenuation. For a combined 1.3 dB boost this gives −3 dB. The graph margin is calculated separately from the modeled response including preamp. Neither figure guarantees protection from clipping in other processing.

History, notes, device details and comparison data stay out of **Copy request**. That action copies the model, chosen strength, recipe instructions and your request. **Copy EQ** includes the filters and preamp. Exporting a library backup separately includes your listening history.

## Offline checks

From the project root, run `node tests/check_recommend.mjs` and `python3 tests/ui_recommend.py`. The UI test accepts `--assets` for an extracted APK asset directory, `--chromium` for a browser executable and `--shots` for optional screenshots. It uses synthetic data and an offline browser.
