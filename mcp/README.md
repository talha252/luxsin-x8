# X8 EQ tools for an AI assistant

The assistant interprets a listening preference. These tools build an EQ draft with the same filter designer used by X8 Monitor. The user transfers one line to the app to inspect the curve. The tools have no X8 network client and cannot read live presets, apply filters, change gain or update firmware.

## Try a draft on the phone

1. In X8 Monitor, open **AI EQ → ChatGPT / MCP**. Select your T5 or LYD 5, choose intensity and describe the change. For example, try “Clearer vocals and less bass masking.”
2. Tap **Copy request** and paste the request into an assistant. If a tool connection is configured, the assistant can call `x8_design_eq`. Without a connection, it can use the goal IDs included in the request. The manual exchange alone does not establish an MCP session.
3. Copy just the recipe line into **Paste reply** and tap **Preview curve**. Check the device and intensity before using the curve. A T5 example at normal intensity is `X8EQ1 t5 2 vocal_up bass_down`.

With this example the preview should show a −5 dB manual preamp and three peak filters.

| Center | Gain | Q |
| --- | --- | --- |
| 150 Hz | −4 dB | 0.8 |
| 850 Hz | −1 dB | 1.1 |
| 2,400 Hz | +3.5 dB | 1 |

This is a listening preference. It says nothing about measured room acoustics. The recipe describes a whole draft. Adding it to a preset with overlapping filters could double the adjustment.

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

4. Reload the host, confirm it lists the three tools below, then ask “Use x8_design_eq for my T5 with vocal_up and bass_down at intensity 2. Give me only the recipe.” Inspect the host's tool trace to verify that it actually made the call. A correctly formatted line on its own does not prove this.

The stdio process never makes an outbound request. The AI host may transmit your chat and tool results to its own model provider. Keep listening requests free of network details and private data.

## Tool contract

| Tool | Inputs | Result |
| --- | --- | --- |
| `x8_list_profiles` | Empty object | The six local T5 and LYD 5 starting profiles. |
| `x8_design_eq` | `device`, `intensity`, `intents` | A draft based on one to four distinct, compatible goals chosen by the host. |
| `x8_request_eq` | `device`, `intensity`, `text` | A draft from the same local English and Turkish intent classifier used on Android. Give it a single line of at most 320 characters. |

Use `t5` or `lyd5` for the device. Intensity is an integer from 1 to 3, meaning gentle, normal or strong. A structured example follows.

```json
{"device":"t5","intensity":2,"intents":["vocal_up","bass_down"]}
```

The available goal IDs are `bass_down`, `bass_up`, `vocal_up`, `vocal_down`, `warmth_up`, `warmth_down`, `treble_up`, `treble_down`, `sibilance_down` and `punch_up`. Opposite directions and the combination of `treble_up` with `sibilance_down` are rejected. A conflicting or unrecognized input should lead to clarification.

On success, draft tools place the recipe in `structuredContent.recipe` and in the first text block. The full JSON follows in the second text block for older clients. It includes the proposed filters, manual preamp, Batch Edit text, and a 48 kHz response estimate. Modeled peak and headroom include the preamp. The phone regenerates its own draft from the recipe. Never paste the JSON or the Batch Edit block into the recipe field.

## Verify the integration

Run `node tests/check_mcp.mjs` from the repository root. This client fixture launches the real Node process and tests initialization, discovery, tool calls, English and Turkish parity, rejection of invalid inputs, and message framing. The optional `python3 mcp/check_sdk.py` smoke test uses the official Python MCP SDK if installed. The server itself only needs Node.

The implementation targets [MCP initialization](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle), [stdio framing](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) and [tool calls](https://modelcontextprotocol.io/specification/2025-11-25/server/tools). It supports protocol versions 2025-11-25 and 2025-06-18. Each stdio message is one UTF-8 line up to 65,536 bytes. Closing standard input exits the process.
