# EQ library · Android 0.11

Use **EQ library** from the start screen, Overview or AI EQ. Everything in this library works without an X8 connection. It cannot apply a filter, play a track, change an output or switch an X8 preset.

For connected listening, open [Live A/B](../../GUIDE.md#live-eq) from **EQ presets** or **AI EQ**. Its votes join the same model’s history. Live EQ has separate app-private copies of the X8 preset list. Library exports exclude these device copies.

## First comparison

1. Open **AI EQ → Clearer vocals → Design EQ**. Name the version “Vocal focus” and add a listening note. Tap **Save on phone**. Change the strength to Gentle and save again as “Vocal focus, gentle”.
2. In **EQ library → Versions**, choose the two curves for the same model. A is solid amber and B is dashed mint. The 48 kHz graph excludes both preamps to compare tonal shape. The saved names and notes can be edited without changing the filters. **Open in AI EQ** loads a saved recipe and **Save on phone** makes a new entry. **Undo** reverses the most recent library change, including a removal or a restore. The selected curve pair persists.
3. For actual listening, use two presets that are already on the X8. Tap **Listen to this pair** or open **A/B**. You can enter the exact X8 labels manually. Local names are a reference. The app has no way to verify that the device slots contain the same settings.
4. Switch between those slots **on the X8 yourself**. Replay the same passage at a comparable level. Tap **Heard A** and **Heard B** after listening to each. Choose A, B or Tie, add a note and save. This is a sighted preference log. The phone does no loudness matching. Skip ends the session without a vote.
5. **Resume library** restores the most recent unfinished comparison. The two heard marks survive a restart. Vote and note text are committed when you save the result. The app keeps 32 recent votes and up to 48 versions per model. Votes retain the labels used at the time of listening.

## LYD 5 measurements

**Room** accepts one left and one right speaker trace from an Android document picker. Use UTF-8 REW text or CSV with frequency (Hz), magnitude (dB) and optional numeric phase. Supply at least eight different frequencies within 20 Hz to 20 kHz. The file limit is 2 MiB per side. Binary .mdat projects and WAV files are outside this format. The app imports an existing measurement. It does not record the microphone or run a sweep.

Use **Left** or **Right** to overlay an LYD 5 profile. **Left vs right** compares the two measurements. The prediction adds the selected digital filter magnitude in dB to the imported magnitude. It uses a 48 kHz reference rate, log-frequency interpolation within the measured band and optional digital preamp. For a useful prediction of a new preset, start with a measurement taken without that EQ. The graph does not subtract an existing EQ, estimate phase, calibrate SPL or correct room nulls. Keep the original data separately. The library retains at most 320 sampled points per side, preserving peaks and dips within bins.

## Restore and privacy

**Backup → Export JSON** uses Android's local file picker. The backup is readable text. It contains recipes, version names and notes, curve choices, A/B sessions and results, and reduced measurement points. A name or note can reveal personal information. The app does not add the X8 address, update token, device responses, raw assistant requests, file paths, language or undo snapshot.

To restore, select **Choose a backup**, inspect the counts, then tap **Replace library**. The app validates the whole file before replacing anything. A normal restore has one level of Undo until the next library edit. If local data is unreadable, automatic writes stop. Only an explicit replacement with a validated backup can unlock storage, and an unreadable document cannot be recovered by Undo.

## Persistence and compatibility

The first launch imports valid 0.10 drafts into separate T5 and LYD 5 histories. Later launches use the private JSON snapshot. The legacy preference is read only when this snapshot is absent. A deleted old version will stay deleted. The file includes settings and one undo snapshot. Android writes to a temporary file and replaces the previous file atomically. A failed save leaves the in-memory library and previous file unchanged. The JSON picker limit is 1 MiB. The app caps the payload at 440 KiB to leave room for Undo and settings. The schema accepts only known fields, with bounded text, device-specific recipes, valid curve references and ordered measurement points. Changing the application language or browsing tabs does not consume Undo.

Use **TR** or **EN** to switch languages. Names, notes, device values, assistant protocol text, raw diagnostics and release notes retain their original content. The Android lab translates its surrounding controls. Its simulated pixel panel and the separate standalone lab keep their original text.

## Device acceptance checks

- Upgrade v0.10 with two saved recipes. Confirm two independent histories after restart.
- Save two new versions on one model, switch to the other, then reopen a saved version. Check the notes and the selected A/B pair.
- Export to local storage. Cancel the document picker, then import the same file. Verify the preview, replace and Undo.
- Start A/B, mark one side, close the app and resume. Verify no result is recorded until both are marked and a preference is saved.
- Select a real left and right measurement and compare several frequencies against the source export. The repository screenshots use synthetic curves and votes.
