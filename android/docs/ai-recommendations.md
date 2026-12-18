# AI EQ recommendations

In **AI EQ**, preview a local design or an imported X8EQ1 recipe. The suggestion appears below the strength buttons. For Speech, Stadium or Music, open **Setup & details** first. **Preview** tries the suggested strength in the editor. The existing **Save version** button creates a new local copy. Suggestions never apply EQ, select an X8 slot or overwrite a saved version.

## Teach the app a preference

1. Save a Gentle version and a Standard version of the same request on the same model.
2. Open **A/B listening**. Choose the two saved names and compare the corresponding presets manually on the X8. Use the same passage at a similar level.
3. Record your choice and return to the preview. The suggestion reports the number of matching comparisons and how often the suggested strength won.

The app uses the last 32 results for this model. Each decisive comparison of different strengths with the same goals adds one point to the winner and subtracts one from the other strength. A unique positive leader wins. Otherwise a custom design starts with Gentle and a listening preset keeps its original recommendation. The preview keeps your current choice until you tap a strength or **Preview**.

The [local library](library.md) stores A/B labels. Matching requires the full saved version number and title. Manual labels are indistinguishable from matching saved labels. Renaming or deleting a version can remove its matches. Tied votes, unrelated goals and unrecognized labels are ignored. The built-in Vocal and Bass trim profiles match Standard for their respective goals. Balanced counts as an approximation of Gentle for less bass and clearer vocals. The app identifies that approximation in the suggestion.

## Read the comparison

For a fresh X8 selection on the matching output, three values show draft gain minus selected filter gain at 120 Hz, 2.2 kHz for LYD 5 or 2.4 kHz for T5, and 8 kHz. Positive values mean the draft applies more gain at that frequency. Both filter curves use a 48 kHz model with preamps excluded. The numbers describe selected settings even if PEQ is off. They cannot establish audible output, room response or SPL.

The comparison requires matching selection, PEQ switch and counter readings. The last connection check expires after 4.5 seconds. Status and the preset bank expire after 30 seconds. A pause, lost connection, inconsistent readings, unsupported filter or changed output removes the figures. Use **Compare with X8** to inspect the full curves and preamps.

The preview preamp adds up all positive peak gains, rounds the total up to a whole dB and adds 1 dB of attenuation. For a combined 1.3 dB boost this gives −3 dB. The graph margin is calculated separately from the modeled response including preamp. Neither figure guarantees protection from clipping in other processing.

History, notes, device details and comparison data stay out of **Copy request**. That action copies the model, chosen strength, recipe instructions and your request. **Copy EQ** includes the filters and preamp. Exporting a library backup separately includes your listening history.

## Offline checks

From the project root, run `node tests/check_recommend.mjs` and `python3 tests/ui_recommend.py`. The UI test accepts `--assets` for an extracted APK asset directory, `--chromium` for a browser executable and `--shots` for optional screenshots. It uses synthetic data and an offline browser.
