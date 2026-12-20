# X8 EQ tools for an AI assistant

For a first edit, follow the [X8 Monitor EQ tutorial](../docs/EQ-Tutorial.md). On the phone, **AI EQ → Local model → Design EQ** works offline. You can edit and apply the result in the app without copying anything.

Use these optional Model Context Protocol (MCP) tools when you want an assistant to suggest a curve. They run the same filter designer as X8 Monitor. They cannot read live presets, send changes to the X8 or update firmware. The one-line recipe transfers a draft from the assistant to your phone.

## Ask ChatGPT about an existing draft

1. In **EQ Studio → Edit → AI EQ**, describe the sound you want in English or Turkish, or select up to four goals. A longer request can describe when the sound bothers you, such as “The voices get buried under the bass drum, but I like the weight of the bass guitar.”
2. Open the ChatGPT option and inspect the text. It includes your request, the selected T5 or LYD 5 profile, sample rate or 48 kHz reference, preamp and filter rows. The **OFF** marker identifies bypassed bands. The app omits preset names, device identifiers, addresses, listening history and audio. Keep private details out of your own request.
3. Copy the text and paste it into ChatGPT yourself. If connected, ChatGPT can use the existing `x8_design_eq` tool to validate its choice of goals. Only `device`, `intensity` and `intents` belong in that call. The prompt also lists the allowed goals for an assistant without a tool connection. Copying never starts a connection.
4. Return to the same draft. Paste only the single `X8EQ1` line into the assistant and review the changes. A recipe for a different profile, conflicting goals, device commands or extra instructions cannot enter the editor. The original curve stays intact until you choose to edit the local copy.

The MCP tool calculates a standalone example. Its example gain, preamp and headroom values describe that example alone. In the editor, the phone uses the returned goals and strength to recalculate the proposed bands against your current curve. You can deselect individual changes. Audition and **Apply on X8** remain separate actions.

## Try a draft on the phone

1. Open **AI EQ → Assistant (optional)**. Choose **T5 · 3rd gen** and **Standard**. For a quick rehearsal, tap **Try example** and go to step 3. This fills in the example locally.
2. To use an assistant, enter “Clearer vocals and less bass masking.” Check **Review request**, then tap **Copy request** and paste it into your assistant. The assistant can call `x8_design_eq` if connected, or use the goal IDs in the request. Paste only the returned `X8EQ1` line into **Paste reply**.
3. Check that the recipe matches the selected model. Tap **Preview curve**. The example line is `X8EQ1 t5 2 vocal_up bass_down`. Previewing the graph leaves the X8 unchanged.

With this example the preview should show a −5 dB manual preamp and three peak filters.

| Center | Gain | Q |
| --- | --- | --- |
| 150 Hz | −4 dB | 0.8 |
| 850 Hz | −1 dB | 1.1 |
| 2,400 Hz | +3.5 dB | 1 |

The graph models a whole draft, including its preamp. It does not measure your room or listening level. Avoid stacking the same adjustments on an existing preset.

With a connected X8, choose **Edit EQ** to refine the draft. Live starts off. To keep a curve on the X8, review **Apply on X8**. Confirm **Select on X8** for a matching preset or **Create & apply** for a new one. Existing presets are preserved. Wait for verification and check whether PEQ is on. **Enable PEQ** is a separate action. If the app reports a mismatch, check that the X8 uses Headphones for T5 or XLR for LYD 5.

## Connect an MCP host

Choose the transport your host accepts. The [Streamable HTTP and ChatGPT setup](REMOTE.md) covers URL-based clients. The steps below cover a local assistant that can launch a standard input/output process.

1. Keep the repository together on the machine running the MCP host. Use Node.js 20 or later. There are no npm dependencies. The server imports trusted local files from `android/assets/` by path relative to its own module.
2. In the host's local MCP settings, choose the stdio transport. Set the command to `node` and supply the absolute path to `mcp/server.mjs` as the only argument. If needed, point the command at your Node executable directly. No device IP or API key belongs in this configuration.
3. For hosts using the [mcpServers configuration](https://modelcontextprotocol.io/docs/develop/connect-local-servers), merge the following entry into the existing configuration and replace the example path.

```json
{
  "mcpServers": {
    "x8-eq": {
      "command": "node",
      "args": ["/absolute/path/to/luxsin-x8/mcp/server.mjs"]
    }
  }
}
```

4. Reload the host, confirm it lists the three tools below, then ask “Use x8_design_eq for my T5 with vocal_up and bass_down at intensity 2. Give me only the recipe.” Inspect the host's tool trace to verify that it made the call. The manual recipe exchange also works without a tool connection.

The stdio process never makes an outbound request. The AI host may transmit your chat and tool results to its own model provider. Keep listening requests free of network details and private data.

## Tool contract

| Tool | Inputs | Result |
| --- | --- | --- |
| `x8_list_profiles` | Empty object | The six local T5 and LYD 5 starting profiles. |
| `x8_design_eq` | `device`, `intensity`, `intents` | A draft based on one to four distinct, compatible goals chosen by the host. |
| `x8_request_eq` | `device`, `intensity`, `text` | A draft from the Android English and Turkish intent classifier. Give it one nonblank line of up to 320 UTF-16 code units. Control characters and Unicode line or paragraph breaks are rejected. |

Use `t5` or `lyd5` for the device. The intensity values match the phone's **Gentle** (1), **Standard** (2) and **Strong** (3). This call to `x8_design_eq` reproduces the example above.

```json
{"device":"t5","intensity":2,"intents":["vocal_up","bass_down"]}
```

The available goal IDs are `bass_down`, `bass_up`, `vocal_up`, `vocal_down`, `warmth_up`, `warmth_down`, `treble_up`, `treble_down`, `sibilance_down` and `punch_up`. Opposite directions and the combination of `treble_up` with `sibilance_down` are rejected. A conflicting or unrecognized input should lead to clarification.

On success, draft tools place the recipe in `structuredContent.recipe` and in the first text block. The full JSON follows in the second text block for older clients. It includes the proposed filters, manual preamp, Batch Edit text, and a 48 kHz response estimate. Modeled peak and headroom include the preamp. The phone regenerates its own draft from the recipe. Never paste the JSON or the Batch Edit block into the recipe field.

## Verify the integration

Run these checks from the repository root. They use bundled data and require no physical X8.

| Command | What a pass confirms |
| --- | --- |
| `node tests/check_mcp.mjs` | The stdio process handles discovery, six profiles, English and Turkish parity, malformed frames, conflicting goals and multiline rejection. |
| `node tests/check_eq_handoff.mjs` | Studio exports only the reviewed context and accepts matching MCP recipe lines. It rejects mismatched profiles, unsupported edits and extra commands. |
| `node tests/check_http.mjs` | Two temporary loopback listeners enforce request, size and origin checks and return a valid draft. |
| `python3 -B mcp/check_sdk.py` | The optional Python MCP SDK can initialize a stdio session, use all three tools and detect a conflict. |

The three Node.js checks run as part of `make check`. An external assistant connection needs a separate check in the host's tool trace.

The implementation targets [MCP initialization](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle), [stdio framing](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) and [tool calls](https://modelcontextprotocol.io/specification/2025-11-25/server/tools). It supports protocol versions 2025-11-25 and 2025-06-18. Each stdio message is one UTF-8 line up to 65,536 bytes. Closing standard input exits the process.
