# AI EQ recommendations

## Edit an existing draft

Choose **EQ Studio → Edit → AI EQ** to adjust your current copy. Type a short English or Turkish request, or select up to four compatible goals. Tap **Review changes** and try **Gentle**, **Standard** or **Strong**. The [local model](../../docs/intent-model.md) recognizes ten goals. It receives no audio. The [suggestion tool](../assets/eq-assist.js) has no X8 command path.

The [assistant](../assets/eq-advisor.js) shows filter gain at 120 Hz, 2.2 kHz for LYD 5 or 2.4 kHz for T5, and 8 kHz. It also shows the peak before preamp. These are modeled values. The assistant compares the active filters to the chosen profile at five frequencies across half an octave around each target. Overlapping filters count together. A partly covered goal can get a smaller adjustment, while an already covered goal can be skipped. Choosing the same goal again does not guarantee an additional boost.

1. Review the proposed filter changes. A matching active peak keeps its frequency and Q while the suggested gain change is added to its gain. Shelves and bypassed filters are left alone.
2. New suggestions can use free space or replace a neutral peak. When space is tight, an existing broad peak with Q at most 2 and within a quarter octave of the target can receive the adjustment. Confirm the displayed band and frequency. Deselecting one change leaves the other destinations fixed.
3. Compare the two filter shapes before preamp. The app retains the original trim or lowers it to cover the conservative headroom requirement. If bands, gain, rate or trim exceed the [limits](transport.md#live-eq), deselect a row or reduce the strength.
4. Tap **Use in draft** to apply the selected edits and trim in one local undo step. Live stays off. **B Edited** auditions the result separately. Use **History** to save a named snapshot or **Apply on X8** to review a device change.

## Ask ChatGPT for a second opinion

Use [ChatGPT → View request](../../reports/chatgpt-28.png) to review what you will copy. The app includes the numerical draft, profile, rate and request. It omits preset names, identifiers, history and audio. Check the details you typed yourself. Only paste what you want to share.

The [optional MCP exchange](../../mcp/README.md#ask-chatgpt-about-an-existing-draft) returns a single recipe line. For example, `X8EQ1 lyd5 2 vocal_up bass_down` requests clearer vocals and less bass at Standard for LYD 5. **Review reply** accepts only a matching profile, a valid strength and compatible goals. The phone calculates the new bands locally and runs the same review as **On device**. The reply cannot send X8 commands.

## Design a separate recipe

In **EQ Studio → AI EQ**, design a curve from a [listening request](../../docs/intent-model.md) or import an X8EQ1 recipe. For **Speech**, **Stadium** or **Music**, open **Details**. The suggestion below the strength buttons reflects preferences saved on this phone for the chosen model.

- **Preview** changes the strength of the local AI EQ recipe. **Save on phone** stores a new version of that recipe.
- **Edit EQ** opens a separate copy for manual changes. Follow the [EQ tutorial](../../docs/EQ-Tutorial.md) to hear **Original** and **Edited** on a connected X8. These buttons send temporary curves and record no preferences. Manual changes in this editor do not update the AI EQ recipe.
- **Apply on X8** opens a review. A confirmed change can reuse a matching slot or create and select a new one. The recommendation alone sends no commands.

## Teach the app a preference

1. Save a Gentle version and a Standard version of the same request on the same model.
2. Use **A/B listening** on the suggestion card or open **EQ library → A/B**. Choose the two saved names and compare the corresponding presets manually on the X8. Use the same passage at a similar level.
3. Record your choice and return to the preview. The suggestion reports the number of matching comparisons and how often the suggested strength won.

The separate **Live A/B** tool can also record named votes. [Blind A/B](../../GUIDE.md#blind-comparison) keeps an independent history and never changes these recommendations. The app uses the last 32 results for this model. Each decisive comparison of different strengths with the same goals adds one point to the winner and subtracts one from the other strength. A unique positive leader wins. Otherwise a custom design starts with Gentle and a listening preset keeps its original recommendation. The preview keeps your current choice until you tap a strength or **Preview**.

The [local library](library.md) stores A/B labels. Matching requires the full saved version number and title. Manual labels are indistinguishable from matching saved labels. Renaming or deleting a version can remove its matches. Tied votes, unrelated goals and unrecognized labels are ignored. The built-in Vocal and Bass trim profiles match Standard for their respective goals. Balanced counts as an approximation of Gentle for less bass and clearer vocals. The app identifies that approximation in the suggestion.

## Read the comparison

For a fresh X8 selection on the matching output, three values show draft gain minus selected filter gain at 120 Hz, 2.2 kHz for LYD 5 or 2.4 kHz for T5, and 8 kHz. Positive values mean the draft applies more gain at that frequency. Both filter curves use a 48 kHz model with preamps excluded. The numbers describe selected settings even if PEQ is off. They cannot establish audible output, room response or SPL.

The editor may use the reported PCM rate for its plots, so high-frequency values can differ slightly from this fixed 48 kHz comparison.

The comparison requires matching selection, PEQ switch and counter readings. The last connection check expires after 4.5 seconds. Status and the preset bank expire after 30 seconds. A pause, lost connection, inconsistent readings, unsupported filter or changed output removes the figures. Use **Compare with X8** to inspect the full curves and preamps.

The preview preamp adds up all positive peak gains, rounds the total up to a whole dB and adds 1 dB of attenuation. For a combined 1.3 dB boost this gives −3 dB. The graph margin is calculated separately from the modeled response including preamp. Neither figure guarantees protection from clipping in other processing.

History, notes, device details and comparison data stay out of **Copy request**. That action copies the model, chosen strength, recipe instructions and your request. **Copy EQ** includes the filters and preamp. A library backup includes named listening votes. [Blind trials and editor snapshots](library.md#studio-data) stay outside that export.

## Offline checks

From the project root, run `node tests/check_recommend.mjs` and `python3 tests/ui_recommend.py`. The UI test accepts `--assets` for an extracted APK asset directory, `--chromium` for a browser executable and `--shots` for optional screenshots. It uses synthetic data and an offline browser.
