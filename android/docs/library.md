# EQ library

Open **EQ library** from the start screen, Overview or AI EQ. Choose **LYD 5** or **T5**. Each has its own saved versions and listening history. You can compare curves, log preferences and export a backup offline.

## Which copy am I editing?

| Action | What changes | How to keep it |
| --- | --- | --- |
| **Open in AI EQ** | Loads the recipe into AI EQ. | Tap **Save on phone** to add a named version and notes. |
| **Edit EQ** beside a version | With a demo or X8 session open, loads a working copy into the editor. A is the starting X8 selection and B is the editable copy. | To keep a manual edit on a connected X8, review **Apply on X8**. The original phone version stays intact. |
| **Backup → Export JSON** | Writes a copy of the local library to a chosen file. | Keep the file separately. It excludes [Studio data](#studio-data) and [device bank snapshots](transport.md#live-eq). |

A version for a different output can be edited locally. Listening and applying that draft require the matching output. For practice, open the [EQ tutorial](../../docs/EQ-Tutorial.md) on the start screen. It uses a simulated bank, makes no edits to the library and records no votes. **Original** and **Edited** in that editor do not record a vote. **Live A/B** from AI EQ offers connected listening and can save a vote to the same history as the manual log below.

## Studio data

**Edit → History** keeps a working draft after an interruption and up to 48 named snapshots for the same unit, output and original X8 preset. The original name, preamp mode, trim and ordered filters must still match. A renamed preset or different output can make an existing snapshot unavailable. Demo has its own history. The offline lesson never saves a snapshot.

- Save the draft by name before switching sources. **Resume** brings back an interrupted draft. **Load** opens a named snapshot. Both restore the selected band, active ruler and local bypass flags. Loading leaves Live off and counts as one undo step.
- Undo and redo have no fixed step count during one editing session. The steps themselves disappear on closing the editor. Discarding the edit or applying it successfully clears its working draft. Use the trash icon and confirm to remove an unwanted entry.
- **Blind A/B → History** keeps the last 48 completed results per model on the phone, including curve parameters, trims, estimated level gap and the choice. Use **Remove → Confirm** to delete an entry. These results are separate from the named votes used by [AI suggestions](ai-recommendations.md).

[Studio storage](../src/com/lab/x8/StudioStore.java) and the [editor](../assets/eq-history.js) keep these data separate from **Backup → Export JSON**. A library import leaves them alone. Uninstalling the app removes them. A named snapshot cannot replace a [backup of a saved X8 row](transport.md#live-eq).

## First comparison

1. Open **AI EQ → Clearer vocals → Design EQ**. Choose Standard. Name the version “Vocal focus” and add a listening note. Tap **Save on phone**. Change the strength to Gentle and save again as “Vocal focus, gentle”.
2. In **EQ library → Versions**, choose the two curves for the same model. A is solid amber and B is dashed mint. The 48 kHz graph excludes both preamps to compare tonal shape. The saved names and notes can be edited without changing the filters. **Open in AI EQ** loads a saved recipe and **Save on phone** makes a new entry. **Undo** reverses the most recent library change, including a removal or a restore. The selected curve pair persists.
3. For actual listening, use two presets that are already on the X8. Tap **Listen to this pair** or open **A/B**. You can enter the exact X8 labels manually. Local names are a reference. The manual A/B log does not verify the contents of the device slots. For a check against the X8, use the connected preset review.
4. Switch between those slots **on the X8 yourself**. Replay the same passage at a comparable level. Tap **Heard A** and **Heard B** after listening to each. Choose A, B or Tie, add a note and save. This is a sighted preference log. For level matching, use the separate [blind listening tool](../../GUIDE.md#blind-comparison). Skip ends the session without a vote.
5. **Resume library** restores the most recent unfinished comparison. The two heard marks survive a restart. Vote and note text are committed when you save the result. The app keeps 32 recent votes and up to 48 versions per model. Votes retain the labels used at the time of listening.

## LYD 5 measurements

**Room** accepts one left and one right speaker trace from an Android document picker. Use UTF-8 REW text or CSV with frequency (Hz), magnitude (dB) and optional numeric phase. Supply at least eight different frequencies within 20 Hz to 20 kHz. The file limit is 2 MiB per side. Binary .mdat projects and WAV files are outside this format. The app imports an existing measurement. It does not record the microphone or run a sweep.

Use **Left** or **Right** to overlay an LYD 5 profile. **Left vs right** compares the two measurements. The prediction adds the selected digital filter magnitude in dB to the imported magnitude. It uses a 48 kHz reference rate, log-frequency interpolation within the measured band and optional digital preamp. For a useful prediction of a new preset, start with a measurement taken without that EQ. The graph does not subtract an existing EQ, estimate phase, calibrate SPL or correct room nulls. Keep the original data separately. The library retains at most 320 sampled points per side, preserving peaks and dips within bins.

## Restore and privacy

**Backup → Export JSON** uses Android's local file picker. The backup is readable text. It contains recipes, version names and notes, curve choices, named A/B sessions and results, and reduced measurement points. A name or note can reveal personal information. The app does not add the X8 address, update token, device responses, raw assistant requests, file paths, language or undo snapshot.

To restore, select **Choose a backup**, inspect the counts, then tap **Replace library**. The app validates the whole file before replacing anything. A normal restore has one level of Undo until the next library edit. If local data is unreadable, automatic writes stop. Only an explicit replacement with a validated backup can unlock storage, and an unreadable document cannot be recovered by Undo.

## Persistence and compatibility

The first launch imports valid 0.10 drafts into separate T5 and LYD 5 histories. Later launches use the private JSON snapshot. The legacy preference is read only when this snapshot is absent. A deleted old version will stay deleted. The file includes settings and one undo snapshot. Android writes to a temporary file and replaces the previous file atomically. A failed save leaves the in-memory library and previous file unchanged. The JSON picker limit is 1 MiB. The app caps the payload at 440 KiB to leave room for Undo and settings. The schema accepts only known fields, with bounded text, device-specific recipes, valid curve references and ordered measurement points. Changing the application language or browsing tabs does not consume Undo.

Use **TR** or **EN** to switch languages. Names, notes, device values, assistant protocol text, raw diagnostics and release notes retain their original content. The Android lab translates its surrounding controls. Its simulated pixel panel and the separate standalone lab keep their original text.

## Device acceptance checks

- Open a saved version with **Edit EQ**, change a band locally, then discard. Reopen it and confirm the recipe is intact. Check that a LYD 5 version on a headphone session cannot send an audition or Apply.
- Compare the same passage with the editor’s **Original** and **Edited**. Confirm the [recommendation history](ai-recommendations.md) stays unchanged.
- Upgrade v0.10 with two saved recipes. Confirm two independent histories after restart.
- Save two new versions on one model, switch to the other, then reopen a saved version. Check the notes and the selected A/B pair.
- Export to local storage. Cancel the document picker, then import the same file. Verify the preview, replace and Undo.
- Start A/B, mark one side, close the app and resume. Verify no result is recorded until both are marked and a preference is saved.
- Select a real left and right measurement and compare several frequencies against the source export. The repository screenshots use synthetic curves and votes.
