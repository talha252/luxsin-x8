# Hardware-class detection

Both public applications, 1.0.31.0 and 1.0.34.0, contain a detector for an unset `hw_version` setting. The routine passes channel argument 5, retries unsuccessful conversions and compares the integer mean of ten successful readings with 100. The threshold comparisons occur at byte offsets `0x151748` and `0x147054` in the respective decompressed applications. Neither the electrical meaning of that channel nor a mapping to board revisions has been established.

The lab accepts synthetic conversion events. It never reads an ADC or a saved class. The diagnostic `x8_detect_stock_class` reproduces the mean comparison for complete sets. The independent policy `x8_detect_class` demands consistent readings with a margin. Both return -1 when their result is unavailable.

| Ten successful readings | Stock comparison | Lab policy |
| --- | --- | --- |
| All 97 | Class 0 | Class 0 |
| All 99 | Class 0 | Unknown |
| All 100 | Class 1 | Unknown |
| All 102 | Class 1 | Class 1 |
| Nine 90s and one 190 | Class 1 | Unknown |

## Calling contract

1. Use one serialized owner. Drain earlier conversions before calling `x8_detect_begin`. Hold output inhibition throughout. Every call to begin discards the previous classification.
2. Call `x8_detect_poll` with monotonic milliseconds and one SAMPLE or ERROR per finished conversion. Samples use an unsigned 16-bit container. The actual ADC resolution is unverified. Poll with WAIT on a periodic tick if no response arrives. A blocked caller cannot enforce deadlines.
3. Allow at most twelve attempts for ten samples. The third error ends collection immediately. Neither WAIT nor ERROR extends the stall deadline. A gap of 250 ms without success, an elapsed time of 1500 ms, a backwards tick or invalid input ends the session without a class. Unsigned differences tolerate a normal 32-bit tick rollover.
4. Only ten values all at most 97 or all at least 102 give a COMPLETE result. A mixed or marginal set returns AMBIGUOUS. Terminal states ignore late replies until a new session.

All margins, deadlines and retry limits are synthetic. A future adapter must characterize noise, timing and failure signatures against a verified hardware reference. A stuck input can pass the consistency check. Even a COMPLETE result cannot establish an exact board, set a boot compatibility flag, assign pins or authorize audio.
